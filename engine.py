"""Offline CPU inference. Each request owns its RNG and KV cache."""
import codecs
import json
import mmap
import warnings
import re
import secrets
import time
from pathlib import Path

import torch
from transformers import GPT2Config, GPT2LMHeadModel, GPT2Tokenizer
from transformers.modeling_utils import no_init_weights, init_empty_weights
from transformers.generation.logits_process import TopKLogitsWarper, TopPLogitsWarper
from conversation import Boundary

WINDOW = 1024
KEEP = 896
END = re.compile(r"""(?:[.!?。！？][”’"')\]]*|\n\n)\s*$""")


def validate(p):
    if not isinstance(p, dict) or not isinstance(p.get("text"), str):
        raise ValueError("Invalid prompt")
    if p.get("mode") not in ("Auto", "Fixed", "Continuous"):
        raise ValueError("Invalid length mode")
    for key, low, high, integer in [
        ("temp", .1, 1.5, False), ("k", 0, 50257, True),
        ("p", .01, 1, False), ("limit", 1, 4096, True),
        ("seed", 0, 4294967295, True), ("penalty", 1, 2, False), ("ngram",0,8,True)
    ]:
        v = p.get(key, {"penalty":1, "ngram":0}.get(key))
        if key == "seed" and v is None:
            continue
        if type(v) not in (int, float) or not low <= v <= high or (integer and type(v) != int):
            raise ValueError(f"Check {key} ({low}–{high})")


def repeated(ids):
    # Ignore ordinary short repetitions. Stop on four identical phrases.
    for width in range(4, min(48, len(ids)//4)+1):
        if ids[-width:]*4 == ids[-4*width:]:
            return True
    return False


class Engine:
    def __init__(self, directory: Path, spec):
        torch.set_num_threads(8)
        self.tok = GPT2Tokenizer(vocab_file=str(directory/"vocab.json"), merges_file=str(directory/"merges.txt"))
        config = GPT2Config(n_embd=spec["width"], n_head=spec["heads"], n_layer=spec["layers"])
        # Only the registry's hash-verified GPT-2 FP32 files enter this path.
        # File-backed, read-only tensors avoid a second private allocation on
        # Windows. Never train or write in-place against this inference model.
        config._attn_implementation = "eager"
        with no_init_weights(), init_empty_weights(include_buffers=False):
            self.net = GPT2LMHeadModel(config)
        with (directory/"model.safetensors").open("rb") as stream:
            length = int.from_bytes(stream.read(8),"little")
            if not 0 < length < 8*1024*1024:
                raise ValueError("Invalid tensor header length")
            header=json.loads(stream.read(length))
            self.mapping=mmap.mmap(stream.fileno(),0,access=mmap.ACCESS_READ)
            for name, param in list(self.net.transformer.named_parameters()):
                item=header.get(name) or header.get("transformer."+name)
                if not item or item["dtype"]!="F32" or item["shape"]!=list(param.shape):
                    raise ValueError("Unexpected tensor: "+name)
                start,end=item["data_offsets"]
                if start<0 or end-start!=param.numel()*4 or 8+length+end>len(self.mapping):
                    raise ValueError("Truncated tensor: "+name)
                with warnings.catch_warnings():
                    warnings.filterwarnings("ignore",message="The given buffer is not writable.*")
                    tensor=torch.frombuffer(self.mapping,dtype=torch.float32,count=param.numel(),
                                            offset=8+length+start).view(param.shape)
                parent,attr=name.rsplit(".",1)
                layer=self.net.transformer.get_submodule(parent)
                setattr(layer,attr,torch.nn.Parameter(tensor,requires_grad=False))
        self.net.tie_weights()
        if self.net.lm_head.weight is not self.net.transformer.wte.weight or self.net.num_parameters()!=spec["params"]:
            raise RuntimeError("Unexpected GPT-2 parameter count or output head")
        self.net.eval()
        assert all(x.device.type == "cpu" and x.dtype == torch.float32 for x in self.net.parameters())
        self.byte_tokens = [bytes(self.tok.byte_decoder[c] for c in self.tok.decoder[i])
                            for i in range(self.tok.eos_token_id)]
        self.newlines = [i for i,b in enumerate(self.byte_tokens) if b"\n" in b]

    def encode(self, text):
        return self.tok.encode(text, add_special_tokens=False, verbose=False)

    def stream(self, request, cancel):
        with torch.inference_mode():
            yield from self._stream(request, cancel)

    def _stream(self, req, cancel):
        seed = req.get("seed")
        if seed is None:
            seed = secrets.randbits(32)
        generator = torch.Generator().manual_seed(seed)
        top_k = TopKLogitsWarper(req["k"]) if req["k"] else None
        top_p = TopPLogitsWarper(float(req["p"])) if req["p"] < 1 else None
        ids = self.encode(req["text"]) or [self.tok.eos_token_id]
        history = ids[-WINDOW:]
        context = len(history)
        dropped = len(ids)-context
        chat = "messages" in req
        boundary = Boundary() if chat else None
        penalty, order = req.get("penalty",1), req.get("ngram",0)
        yield dict(event="start", seed=seed, context=context, dropped=dropped, prompt=len(ids),
                   source=req["text"] if chat else None, omitted=req.get("omitted",0))
        cache = None
        inputs = history[:]
        decoder = codecs.getincrementaldecoder("utf-8")("replace")
        recent, tail = [], ""
        n = 0
        start = time.perf_counter()
        reason = "Stopped"
        while not cancel.is_set():
            if context == WINDOW:
                # GPT-2 uses learned absolute positions. Rebuild at position 0.
                history = history[-KEEP:]
                dropped += WINDOW-KEEP
                context = len(history)
                inputs, cache = history[:], None
            x = torch.tensor([inputs], dtype=torch.long)
            out = self.net(x, past_key_values=cache, use_cache=True, logits_to_keep=1)
            if cancel.is_set():
                break
            cache = out.past_key_values
            scores = out.logits[:, -1, :].clone()
            if chat:
                # Lower the chance of starting a new speaker, without forcing padding.
                if req.get("continuation") and n < 3:
                    scores[:,self.newlines] = -torch.inf
                    scores[:,self.tok.eos_token_id] = -torch.inf
                elif n < req["encourage"]:
                    scores[:,self.newlines] -= 3.5
            if penalty != 1 and recent:
                seen = list(set(recent))
                values = scores[:, seen]
                scores[:, seen] = torch.where(values<0,values*penalty,values/penalty)
            if order and len(recent)>=order:
                prefix = recent[len(recent)-order+1:]
                banned = {recent[i+order-1] for i in range(len(recent)-order+1)
                          if recent[i:i+order-1]==prefix}
                if banned:
                    scores[:,list(banned)] = -torch.inf
            scores = scores / req["temp"]
            if top_k:
                scores = top_k(x, scores)
            if top_p:
                scores = top_p(x, scores)
            probs = scores.softmax(-1)
            token = torch.multinomial(probs, 1, generator=generator).item()
            del out
            if token == self.tok.eos_token_id:
                reason = "End of text"
                break
            inputs = [token]
            history.append(token)
            if len(history) > WINDOW:
                history = history[-WINDOW:]
                dropped += 1
            context = len(history)
            n += 1
            recent = recent[-191:] + [token]
            chunk = decoder.decode(self.byte_tokens[token])
            stop = False
            if chat:
                chunk, stop = boundary.feed(chunk)
            tail = (tail+chunk)[-100:]
            extra = {}
            if req.get("inspect"):
                values, keys = torch.topk(probs[0],10)
                extra = dict(token=token, piece=self.tok.decoder[token], probability=probs[0,token].item(),
                             candidates=[[self.tok.decoder[i],v] for i,v in zip(keys.tolist(),values.tolist()) if v])
            yield dict(event="token", text=chunk, n=n, context=context,
                       dropped=dropped, seconds=time.perf_counter()-start, **extra)
            if stop:
                reason = "Next speaker"
                break
            if chat and n >= req["chat_cap"]:
                reason = "Reply limit"
                break
            if req["mode"] == "Fixed" and n >= req["limit"]:
                reason = "Token limit"
                break
            if req["mode"] != "Fixed" and repeated(recent):
                reason = "Repetition"
                break
            if req["mode"] == "Auto":
                if n >= (req["sentence_after"] if chat else 64) and END.search(tail) and not re.search(r"\b(Mr|Mrs|Ms|Dr|Prof|St|e\.g|i\.e)\.$",tail):
                    reason = "Natural break"
                    break
                if n >= 192:
                    reason = "Auto limit"
                    break
        yield dict(event="done", n=n, seconds=time.perf_counter()-start, reason=reason,
                   context=context, dropped=dropped, partial_bytes=len(decoder.getstate()[0]))
