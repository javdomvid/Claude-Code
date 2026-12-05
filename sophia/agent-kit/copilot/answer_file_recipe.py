"""SOPHIA · recipe for an AI that can run Python (Copilot code interpreter, ChatGPT, Claude, Gemini…):
build the ANSWER FILE of a "file for the AI", with the pictures of the source inside it.

Give this file to the agent as knowledge (rename it answer_file_recipe.txt if .py is not accepted).
The agent writes the proposal(s) as the instructions say, then runs make_answer(...). The person
downloads the file at once (files made by a code interpreter last only for the session) and drops
it on SOPHIA. Nothing here reads or writes keys: the file for the AI never holds any.
"""
import base64, io, json, zipfile

MIME = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp"}
LIMIT = 15 * 1024 * 1024  # SOPHIA refuses pictures larger than 15 MB (and 40 megapixels)


def pictures_from_docx(path):
    """Word: the pictures are files inside the .docx (word/media). → [(name, bytes)] in file order."""
    out = []
    with zipfile.ZipFile(path) as z:
        for n in sorted(z.namelist()):
            ext = n.rsplit(".", 1)[-1].lower()
            if n.startswith("word/media/") and ext in MIME:
                out.append((n.split("/")[-1], z.read(n)))
    return out  # .emf/.wmf drawings are skipped: ask the person for a screenshot of them


def pictures_from_pdf(path):
    """PDF: the images of each page, if a PDF library is available (pypdf or PyMuPDF). → [(name, bytes)]."""
    try:
        from pypdf import PdfReader
        out = []
        for i, page in enumerate(PdfReader(path).pages, 1):
            for j, im in enumerate(page.images, 1):
                ext = im.name.rsplit(".", 1)[-1].lower()
                if ext in MIME:
                    out.append(("page%d-%d.%s" % (i, j, ext), im.data))
        return out
    except ImportError:
        pass
    try:
        import fitz  # PyMuPDF
        out, doc = [], fitz.open(path)
        for i, page in enumerate(doc, 1):
            for j, info in enumerate(page.get_images(full=True), 1):
                pix = fitz.Pixmap(doc, info[0])
                if pix.n > 4:
                    pix = fitz.Pixmap(fitz.csRGB, pix)
                out.append(("page%d-%d.png" % (i, j), pix.tobytes("png")))
        return out
    except ImportError:
        return []  # no PDF library: name the figures in insertImage and the person adds the files


def data_uri(name, data):
    ext = name.rsplit(".", 1)[-1].lower()
    if ext not in MIME:
        raise ValueError(name + ": SOPHIA takes PNG, JPEG or WebP pictures")
    if len(data) > LIMIT:
        raise ValueError(name + ": larger than 15 MB")
    return "data:%s;base64,%s" % (MIME[ext], base64.b64encode(data).decode("ascii"))


def make_answer(proposals, pictures, file_name="AI_answer.json"):
    """proposals: one proposal (dict) or a list (one per section). pictures: {asset name: bytes}
    for every insertImage "asset". Each proposal gets only the pictures it uses. Writes the file
    (use the name the file for the AI gives, e.g. respuesta_IA.json) and returns its path."""
    items = proposals if isinstance(proposals, list) else [proposals]
    for p in items:
        used = [op["asset"] for op in p.get("operations", []) if op.get("op") == "insertImage"]
        missing = [a for a in used if a not in pictures]
        if missing:
            raise ValueError("pictures missing for insertImage: " + ", ".join(missing))
        if used:
            p["assets"] = {a: data_uri(a, pictures[a]) for a in used}
    with open(file_name, "w", encoding="utf-8") as f:
        json.dump(items if len(items) > 1 else items[0], f, ensure_ascii=False, indent=1)
    return file_name


# Example (comment out in real use):
# pics = dict(pictures_from_docx("source.docx"))          # {"image1.png": b"..."}
# proposal = {"schema": "sophia.proposal/1", ..., "operations": [
#     {"op": "insertImage", "targetBlockId": "b-...", "asset": "image1.png", "caption": "Figure 1 · ...", "alt": "..."}]}
# make_answer(proposal, {"image1.png": pics["image1.png"]}, "respuesta_IA.json")
