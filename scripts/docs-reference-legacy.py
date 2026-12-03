# Prints the layouts table and the reference reader's functions for docs-reference.ts; run in a legacy-encodings checkout.
import inspect
import json
import pathlib
import sys

sys.path.insert(0, "reference")
import kle  # noqa: E402

for meta in json.loads(pathlib.Path("tables/layouts.json").read_text(encoding="utf-8"))["layouts"]:
    t = json.loads(pathlib.Path("tables/json", meta["id"] + ".json").read_text(encoding="utf-8"))
    cells = [f"`{t['id']}`", t["name"], ", ".join(t["aliases"]) or " ", ", ".join(t["fonts"]), str(len(t["entries"])), t["source"]["commit"][:7]]
    print("| " + " | ".join(cells) + " |")
print("@@")
for name in ["load_tables", "detect", "read", "font_info", "font_key"]:
    f = getattr(kle, name)
    signature = str(inspect.signature(f)).replace("'", '"').replace(str(kle.ROOT) + "/", "")
    print(f"### kle.{name}{signature}\n")
    doc = inspect.getdoc(f)
    if doc:
        print(f"{doc}\n")
print("@@" + ", ".join(f"`{n}`" for n in kle.Result.__dataclass_fields__))
