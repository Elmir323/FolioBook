"""Make a deterministic, WebView-only release. The digest ignores CI run numbers."""
import hashlib, json, os, pathlib, zipfile
base = pathlib.Path("dist")
build = int(os.environ.get("GITHUB_RUN_NUMBER", 1))
with zipfile.ZipFile("library.zip", "w") as archive:
    for path in sorted(base.rglob("*")):
        if path.is_file() and path.name not in {"build.json","sw.js"}:
            entry = zipfile.ZipInfo(path.relative_to(base).as_posix())
            archive.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
payload = pathlib.Path("library.zip").read_bytes()
assert len(payload) < 24*1024*1024 and (base/"index.html").is_file()
manifest = json.dumps(dict(app="uz.elmir.shabash",shell=2,build=build,
    sha256=hashlib.sha256(payload).hexdigest(),size=len(payload)), separators=(",",":"))
(base/"build.json").write_text(manifest)
pathlib.Path("build.json").write_text(manifest)
