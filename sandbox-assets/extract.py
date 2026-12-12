"""Runs inside the sandbox. Reads one PDF and prints its text as JSON. No network is needed or expected."""
import json
import sys

ASSETS = "/tmp/second-look"
for wheel in ("typing_extensions.whl", "pypdf.whl"):
    sys.path.insert(0, f"{ASSETS}/{wheel}")

from pypdf import PdfReader  # noqa: E402

MAX_PAGES = 30
MAX_CHARS = 60_000

reader = PdfReader(f"{ASSETS}/bill.pdf")
pages = reader.pages[:MAX_PAGES]
text = "\n\f\n".join((page.extract_text() or "") for page in pages)
print(json.dumps({"pageCount": len(reader.pages), "text": text[:MAX_CHARS]}))
