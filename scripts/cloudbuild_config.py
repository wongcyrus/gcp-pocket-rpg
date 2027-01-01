"""Generate the same build-and-scan pipeline for both deployment scripts."""
import argparse
import json
from pathlib import Path


def build_config(registry: str, tag: str, multiplayer: bool) -> dict:
    docker = "gcr.io/cloud-builders/docker"
    trivy = "aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36"
    files = {"grader-worker": "src/grader_worker/Dockerfile", "platform-api": "scripts/Dockerfile.platform-api"}
    if multiplayer:
        files["campus-room"] = "src/multiplayer/Dockerfile"
    volume = [{"name": "image-audit", "path": "/audit"}]
    steps, images = [], []
    for service, dockerfile in files.items():
        image = f"{registry}/{service}:{tag}"
        images.append(image)
        archive = "/audit/image.tar"
        steps.extend([
            {"name": docker, "args": ["build", "-f", dockerfile, "-t", image, "."]},
            {"name": docker, "volumes": volume, "args": ["save", "-o", archive, image]},
            {"name": trivy, "volumes": volume, "args": [
                "image", "--input", archive, "--cache-dir", "/audit/cache", "--scanners", "vuln",
                "--severity", "CRITICAL", "--exit-code", "1", "--offline-scan", "--disable-telemetry", "--no-progress",
            ]},
        ])
    # Cloud Build publishes these tags only when every step succeeds.
    return {"steps": steps, "images": images}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("registry")
    parser.add_argument("tag")
    parser.add_argument("--multiplayer", action="store_true")
    args = parser.parse_args()
    args.output.write_text(json.dumps(build_config(args.registry, args.tag, args.multiplayer)), encoding="utf-8")
