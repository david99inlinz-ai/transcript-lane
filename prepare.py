"""Fetch the pinned tinyasr runtime once. Only files inside site/runtime are served."""
import argparse
import gzip
import hashlib
from pathlib import Path
from urllib.request import urlopen

BASE = "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/"
FILES = {
    "web/tinyasr.wasm": "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7",
    "models/silero_vad.onnx.gz": "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
    "models/en-ru-uk.tzf.gz": "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
    "models/zh.tzf.gz": "5c381dab6ed388ac485c957835e3fe0d67edaebf00c98163b0666dabab478eea",
    "models/ko.tzf.gz": "90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0",
}
OUT = Path(__file__).resolve().parent / "site" / "runtime"


def prepare(groups, cache=None):
    OUT.mkdir(exist_ok=True)
    for path, digest in FILES.items():
        if path.endswith(".tzf.gz") and Path(path).name.split(".")[0] not in groups:
            continue
        name = Path(path).name
        print("Preparing", name, flush=True)
        if cache:
            data = (cache / name).read_bytes()
        else:
            with urlopen(BASE + path, timeout=120) as response:
                data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f"Unexpected data for {name}. Check the download and retry.")
        target = OUT / name.removesuffix(".gz")
        temp = target.with_suffix(".part")
        temp.write_bytes(gzip.decompress(data) if name.endswith(".gz") else data)
        temp.replace(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="local directory containing the pinned compressed assets")
    parser.add_argument("--models", nargs="+", choices=("en-ru-uk", "zh", "ko"),
                        default=["en-ru-uk", "zh", "ko"])
    args = parser.parse_args()
    prepare(args.models, args.cache)
