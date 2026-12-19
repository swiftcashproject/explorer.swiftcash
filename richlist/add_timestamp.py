
import json
from datetime import datetime, timezone
from pathlib import Path

file_path = Path(__file__).parent / "richlist.json"

with file_path.open("r", encoding="utf-8") as file:
    holders = json.load(file)

if isinstance(holders, dict):
    raise ValueError("richlist.json is already in the new format.")

data = {
    "lastUpdated": datetime.now().astimezone().isoformat(timespec="seconds"),
    "holders": holders
}

with file_path.open("w", encoding="utf-8") as file:
    json.dump(data, file, indent=2)

print(f"Updated {file_path}")
print(f"Last updated: {data['lastUpdated']}")
print(f"Total holders: {len(holders)}")
