"""Create the two Web encodes, starting with a 1440p60 release master."""
from pathlib import Path
import argparse
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MASTER = ROOT / "trailer/render/APEX-RUSH-LIMIT-JP-1440p60.mp4"
MEDIA = ROOT / "docs/media"

def check(file, width, fps):
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(file)
    ])
    video, audio = json.loads(probe)["streams"]
    assert video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p"
    assert (video["width"], video["height"]) == (width, width * 9 // 16)
    assert video["avg_frame_rate"] == f"{fps}/1" and int(video["nb_frames"]) == 36 * fps
    assert audio["codec_name"] == "aac" and audio["channels"] == 2
    assert abs(float(audio["duration"]) - 36) < .03
    subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(file), "-f", "null", "-"], check=True)
    print(f"{file.name}: {width}x{width * 9 // 16}, {fps} fps, {file.stat().st_size:,} bytes")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--master", type=Path, default=MASTER)
    parser.add_argument("--verify", action="store_true", help="Check existing Pages videos without encoding")
    args = parser.parse_args()
    MEDIA.mkdir(exist_ok=True)
    for name, width, fps, level, crf, rate, buf, bitrate, threads in [
        ("limit-jp", 1920, 60, "4.2", "19", "7400k", "10000k", "192k", "16"),
        ("limit-mobile", 1280, 30, "4.0", "20", "3000k", "4500k", "160k", "14")
    ]:
        dest = MEDIA / (name + ".mp4")
        if args.verify:
            check(dest, width, fps)
            continue
        filt = ("fps=30," if fps == 30 else "") + f"scale={width}:{width * 9 // 16}:flags=lanczos,format=yuv420p"
        temp = MEDIA / (name + ".tmp.mp4")
        subprocess.run([
            "ffmpeg", "-v", "error", "-nostdin", "-y", "-i", str(args.master),
            "-vf", filt, "-c:v", "libx264", "-threads", threads, "-preset", "medium",
            "-profile:v", "high", "-level:v", level, "-crf", crf, "-maxrate", rate,
            "-bufsize", buf, "-g", str(2 * fps), "-movflags", "+faststart",
            "-c:a", "aac", "-b:a", bitrate, "-map_metadata", "-1", str(temp)
        ], check=True)
        check(temp, width, fps)
        temp.replace(dest)

if __name__ == "__main__":
    main()
