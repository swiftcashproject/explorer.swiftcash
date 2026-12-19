
import json
from pathlib import Path
from decimal import Decimal

from web3 import Web3
from eth_abi import encode

# Configuration
RPC_URL = "https://bsc-dataseed.bnbchain.org"
CONTRACT_ADDRESS = "0x68B18cF8cfaFCe135d8c3686c119F7aB6E727Fee"

INPUT_FILE = Path("data_readable")
OUTPUT_FILE = Path("richlist.json")

TOP_N = 2149

# Connect to BNB Chain
w3 = Web3(Web3.HTTPProvider(RPC_URL))

if not w3.is_connected():
    raise ConnectionError("Could not connect to BNB Chain RPC.")

if w3.eth.chain_id != 56:
    raise RuntimeError("Connected to the wrong network.")

contract = Web3.to_checksum_address(CONTRACT_ADDRESS)

# Read the first TOP_N allocation entries
records = []

with INPUT_FILE.open("r", encoding="utf-8") as file:
    for line_number, line in enumerate(file, 1):
        if not line.strip():
            continue

        parts = line.split()

        if len(parts) < 3:
            raise ValueError(f"Invalid line {line_number}: {line.strip()}")

        index = int(parts[0])
        address = parts[1]
        balance = Decimal(parts[2])

        records.append({
            "index": index,
            "address": address,
            "balance": balance
        })

        if len(records) >= TOP_N:
            break

# Calculate which bitmap words are needed
word_indices = sorted({
    record["index"] // 256
    for record in records
})

# Retrieve bitmap words from contract storage
bitmap_words = {}

for word_index in word_indices:
    storage_position = Web3.keccak(
        encode(["uint256", "uint256"], [word_index, 0])
    )

    raw_value = w3.eth.get_storage_at(contract, storage_position)

    bitmap_words[word_index] = int.from_bytes(raw_value, "big")

# Filter out claimed allocations and combine duplicate addresses
combined = {}

for record in records:
    index = record["index"]

    word_index = index // 256
    bit_index = index % 256

    claimed = (
        bitmap_words[word_index] & (1 << bit_index)
    ) != 0

    if claimed:
        continue

    address = record["address"]

    # Ethereum addresses are case-insensitive.
    # Preserve case-sensitive Base58 legacy addresses.
    key = address.lower() if address.startswith("0x") else address

    if key not in combined:
        combined[key] = {
            "address": address,
            "balance": Decimal("0")
        }

    combined[key]["balance"] += record["balance"]

# Build final rich list
richlist = []

for entry in combined.values():
    balance = format(entry["balance"], "f")

    richlist.append({
        "address": entry["address"],
        "balance": balance
    })

# Sort by balance, highest first
richlist.sort(
    key=lambda entry: Decimal(entry["balance"]),
    reverse=True
)

# Write JSON
with OUTPUT_FILE.open("w", encoding="utf-8") as file:
    json.dump(richlist, file, indent=2)

print(f"Entries checked: {len(records)}")
print(f"Bitmap words retrieved: {len(bitmap_words)}")
print(f"Unclaimed allocations: {sum(1 for r in records if not (
    bitmap_words[r['index'] // 256] & (1 << (r['index'] % 256))
))}")
print(f"Unique addresses: {len(richlist)}")
print(f"Duplicate entries combined: {len(records) - sum(
    1 for r in records if not (
        bitmap_words[r['index'] // 256] & (1 << (r['index'] % 256))
    )
) - len(richlist)}")
print(f"Output written to: {OUTPUT_FILE}")
