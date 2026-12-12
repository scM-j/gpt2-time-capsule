"""Pinned GPT-2 releases, local links and resumable, explicit installation."""
import hashlib
import json
import os
from pathlib import Path
import time

REGISTRY = json.loads(Path(__file__).with_name("registry.json").read_text(encoding="utf-8"))
WEIGHTS = "model.safetensors"


class Library:
    def __init__(self, base):
        self.root = base / "models"
        self.root.mkdir(parents=True, exist_ok=True)
        self.file = base / "library.json"
        self.links = {}
        self.preferred = "gpt2-large"
        if self.file.exists():
            cfg = json.loads(self.file.read_text(encoding="utf-8"))
            self.links = cfg.get("links", {})
            self.preferred = cfg.get("preferred", self.preferred)
        self.verified = {}

    def save(self):
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps(dict(links=self.links,preferred=self.preferred),indent=2),encoding="utf-8")
        tmp.replace(self.file)

    def folder(self, key):
        return Path(self.links.get(key, self.root/key))

    def fingerprint(self,key,path):
        return (str(path), *((s.st_size,s.st_mtime_ns) for s in
                             ((path/f).stat() for f in REGISTRY[key]["files"])))

    def list_models(self):
        result = []
        for key, spec in REGISTRY.items():
            folder = self.folder(key)
            try:
                fp = self.fingerprint(key,folder)
                installed = (folder/WEIGHTS).stat().st_size == spec["files"][WEIGHTS]["size"]
            except OSError:
                installed,fp = False,None
            result.append(dict(id=key,title=spec["title"],release=spec["release"],
                params=spec["params"],layers=spec["layers"],heads=spec["heads"],
                size=spec["files"][WEIGHTS]["size"],path=str(folder),installed=installed,
                verified=installed and self.verified.get(key)==fp,linked=key in self.links))
        return result

    def verify(self,key,path,progress):
        spec = REGISTRY[key]
        fp = self.fingerprint(key,path)
        if self.verified.get(key)==fp:
            return
        for name, meta in spec["files"].items():
            f = path/name
            if name=="config.json":
                if f.stat().st_size>65536:
                    raise ValueError("Unexpected config size")
                cfg = json.loads(f.read_text(encoding="utf-8"))
                for field,value in dict(model_type="gpt2",n_layer=spec["layers"],n_embd=spec["width"],
                                        n_head=spec["heads"],vocab_size=50257,n_positions=1024).items():
                    if cfg.get(field)!=value:
                        raise ValueError("Wrong GPT-2 config: "+field)
                continue
            if f.stat().st_size!=meta["size"]:
                raise ValueError("Incorrect file size: "+name)
            progress("Verifying "+name)
            with f.open("rb") as stream:
                if hashlib.file_digest(stream,"sha256").hexdigest()!=meta["sha256"]:
                    raise ValueError("SHA-256 mismatch: "+name)
        if fp!=self.fingerprint(key,path):
            raise ValueError("Model changed while checking")
        self.verified[key]=fp

    def link(self,key,raw,progress):
        if not isinstance(raw,str) or not raw or raw.startswith(("\\\\","//")):
            raise ValueError("Choose a local absolute model folder")
        path=Path(raw.strip().strip('"'))
        if not path.is_absolute() or path.drive.startswith("\\\\") or not path.is_dir():
            raise ValueError("Enter an existing local absolute folder")
        path=path.resolve()
        self.verify(key,path,progress)
        if path==(self.root/key).resolve():
            self.links.pop(key,None)
        else:
            self.links[key]=str(path)
        self.save()

    def download(self,key,progress):
        import requests
        spec=REGISTRY[key]
        target=self.root/key
        if target.exists():
            raise ValueError("Folder already exists. Use Import to link a complete folder.")
        staging=self.root/("."+key+".download")
        staging.mkdir(exist_ok=True)
        for name,meta in spec["files"].items():
            url=f"https://www.modelscope.cn/models/{spec['repo']}/resolve/{spec['revision']}/{name}"
            path=staging/name
            for attempt in range(4):
                pos=path.stat().st_size if path.exists() else 0
                size=meta["size"]
                if pos==size:
                    break
                try:
                    with requests.get(url,headers={"Range":f"bytes={pos}-"} if pos else {},
                                      timeout=(12,45),stream=True) as response:
                        response.raise_for_status()
                        if response.status_code==200:
                            pos=0
                        elif not response.headers.get("Content-Range","").startswith(f"bytes {pos}-"):
                            raise ValueError("Invalid range from server")
                        with path.open("ab" if pos else "wb") as out:
                            for block in response.iter_content(1024*1024):
                                pos+=len(block)
                                if pos>size:
                                    raise ValueError("Unexpected download size")
                                out.write(block)
                                progress(f"Downloading {name} · {pos/size:.0%}")
                    if pos==size:
                        break
                except requests.RequestException:
                    if attempt==3:
                        raise ValueError("Download interrupted. Retry to resume or import a local folder.") from None
                    time.sleep(1+attempt)
            if path.stat().st_size!=size:
                raise ValueError("Incomplete file. Retry to resume.")
            progress("Verifying "+name)
            with path.open("rb") as f:
                checksum=hashlib.file_digest(f,"sha256").hexdigest()
            if checksum!=meta["sha256"]:
                path.rename(self.root/(key+"-"+name+".bad-"+str(time.time_ns())))
                raise ValueError("Checksum failed. Retry to download again.")
        staging.rename(target)
        self.links.pop(key,None)
        self.verified[key]=self.fingerprint(key,target)
        self.save()
