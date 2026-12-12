"""Text templates for an untuned completion model."""
import re

FORMATS = {
    "Dialogue": ("User:", "GPT-2:"),
    "Playful": ("User:", "GPT-2:"),
    "IRC": ("<User>", "<GPT-2>"),
    "Interview": ("Interviewer:", "GPT-2:"),
    "Q&A": ("Q:", "A:"),
    "Time Capsule": ("User (2026):", "GPT-2 (2019):"),
}
ROLES = set(x.lower() for pair in FORMATS.values() for x in pair)
ROLES.update(("user:", "assistant:", "human:", "ai:", "answer:", "question:", "gpt2:"))
EXAMPLES = [
    ("What is your name?", "My name is GPT-2."),
    ("Who created you?", "I was created by OpenAI in 2019."),
    ("Are you human?", "No, I am a language model."),
]
STORIES = [
    ("What's the strangest thing you found?",
     "A photograph of an empty railway station. I looked again under a lamp and saw a tiny figure in the ticket office. It was holding a picture of me."),
    ("What would you send to the future?",
     "A map of my neighborhood with all the street names rubbed out. I'd mark just one spot, the bench where the old men play chess. What would still be there in seven years?"),
]


def prepare(req, encode):
    style = req.get("style")
    messages = req.get("messages")
    if style not in FORMATS or not isinstance(messages,list) or len(messages)%2 != 1:
        raise ValueError("Invalid chat format or history")
    if not all(isinstance(x,str) for x in messages) or not messages[-1].strip():
        raise ValueError("Enter a message")
    user, bot = FORMATS[style]
    length = req.get("length","Balanced")
    if length not in ("Brief","Balanced","Detailed"):
        raise ValueError("Invalid reply length")
    previous = req.get("continuation","")
    if not isinstance(previous,str):
        raise ValueError("Invalid continuation")
    intro = "The following is a conversation between a user and GPT-2, a language model created by OpenAI in 2019."
    if style == "Playful":
        intro += " They trade curious stories, unexpected details and playful questions."
    elif style == "Time Capsule":
        intro += " The user is writing from 2026. GPT-2 replies from August 20, 2019."
    elif style == "Interview":
        intro += " The user is interviewing GPT-2."
    elif style == "IRC":
        intro += "\n*** a user and GPT-2 have joined #general ***"
    def pair(q,a):
        return f"{user} {q.strip()}\n{bot} {a.strip()}\n"
    prefix = intro+"\n\n"
    if req.get("examples",True):
        if style == "Playful":
            prefix += "".join(pair(*p) for p in STORIES)
        elif length == "Detailed":
            prefix += pair("Who are you?", "I'm GPT-2, a language model created by OpenAI in 2019. I learned from written text. Give me the first line of a story and I'll try to imagine the rest.")
        else:
            prefix += "".join(pair(*p) for p in EXAMPLES)
    body = f"{user} {messages[-1].strip()}\n{bot}"
    if previous:
        body += " " + previous.rstrip()
    # Leave room for one answer. Never slice a long user message silently.
    cap = min(req["limit"],256) if req["mode"] == "Fixed" else 192
    budget = 1024-cap
    if len(encode(prefix+body))>budget:
        raise ValueError(f"Message too long. Shorten it to fit {budget} prompt tokens including the template.")
    used = 0
    for i in range(len(messages)-3,-1,-2):
        if not messages[i+1].strip():
            continue
        candidate = pair(messages[i],messages[i+1])+body
        if len(encode(prefix+candidate))>budget:
            break
        body = candidate
        used += 1
    req.update(text=prefix+body, omitted=len(messages)//2-used, chat_cap=cap,
               sentence_after={"Brief":8,"Balanced":40,"Detailed":64}[length],
               encourage=24 if length=="Detailed" else 12 if style=="Playful" and length=="Balanced" else 0)


class Boundary:
    """Hold partial speaker labels until a line can safely be displayed."""
    def __init__(self):
        self.pending = ""
        self.at_start = True

    def feed(self, chunk):
        output = ""
        for char in chunk:
            if char in "\r\n":
                if self.pending.strip():
                    output += self.pending
                    self.pending = ""
                self.pending += char
                self.at_start = True
            elif self.at_start:
                self.pending += char
                label = self.pending.lstrip().lower()
                if label in ROLES:
                    self.pending = ""
                    return output, True
                if not any(role.startswith(label) for role in ROLES):
                    output += self.pending
                    self.pending = ""
                    self.at_start = False
            else:
                output += char
        return output, False
