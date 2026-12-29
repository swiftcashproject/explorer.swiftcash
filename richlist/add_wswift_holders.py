
import csv
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path
from collections import defaultdict

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

TOP_N = 100000  # Set to None to import all holders.

WSWIFT_CSV = Path(
    "export-tokenholders-for-contract-0x99945f484EBc48F5307cC00cF8dCF8d6D3d4B017.csv"
)

RICH_LIST = Path("richlist.json")

# Snapshot before wSWIFT balances are added.
BASE_LIST = Path("richlist_pre_wswift.json")

WEI = Decimal("1000000000000000000")


# --------------------------------------------------
# CSV IMPORT
# --------------------------------------------------

def load_holders(csv_file, label):

    if not csv_file.exists():
        raise FileNotFoundError(f"Missing CSV file: {csv_file}")

    print(f"\nReading {label}: {csv_file.name}")

    holders = defaultdict(Decimal)
    addresses = {}

    with csv_file.open("r", encoding="utf-8-sig", newline="") as f:

        reader = csv.DictReader(f)

        required = {"HolderAddress", "Balance"}

        if not required.issubset(reader.fieldnames or []):
            raise ValueError(
                f"Unexpected CSV format in {csv_file.name}. "
                f"Expected columns: {required}"
            )

        rows = []

        for row in reader:

            address = (row.get("HolderAddress") or "").strip()
            balance_text = (row.get("Balance") or "").strip()

            if not address or not balance_text:
                continue

            try:
                balance = Decimal(balance_text.replace(",", ""))
            except InvalidOperation:
                print(f"Skipping invalid balance: {balance_text}")
                continue

            if balance < 0:
                continue

            rows.append((address, balance))

    # Sort locally to ensure we select the actual top holders.
    rows.sort(key=lambda x: x[1], reverse=True)

    if TOP_N is not None:
        rows = rows[:TOP_N]

    for address, balance in rows:

        key = address.lower()

        if key not in addresses:
            addresses[key] = address

        holders[key] += balance

    print(f"Imported {len(holders)} unique holders from {label}")

    return holders, addresses


# --------------------------------------------------
# MAIN
# --------------------------------------------------

def main():

    if not RICH_LIST.exists() and not BASE_LIST.exists():
        raise FileNotFoundError(
            "richlist.json not found. Run the previous rich-list scripts first."
        )

    # Create the original snapshot only once.
    # This prevents wSWIFT balances being added repeatedly.
    if not BASE_LIST.exists():

        BASE_LIST.write_text(
            RICH_LIST.read_text(encoding="utf-8"),
            encoding="utf-8"
        )

        print(f"Created baseline: {BASE_LIST}")

    # Always start from the baseline.
    with BASE_LIST.open("r", encoding="utf-8") as f:
        original_data = json.load(f)

    # Support both the old array and the metadata-wrapper format.
    if isinstance(original_data, dict):
        original_list = original_data["holders"]
    else:
        original_list = original_data

    combined = {}

    for item in original_list:

        address = item["address"]
        balance = Decimal(str(item["balance"]))
        key = address.lower()

        if key not in combined:
            combined[key] = {
                "address": address,
                "balance": Decimal("0"),
                "liquidBalance": int(item.get("liquidBalance", "0")),
                "shares": str(item.get("shares", "0"))
            }

        combined[key]["balance"] += balance

    # Import wSWIFT holder export.
    wswift_holders, wswift_addresses = load_holders(
        WSWIFT_CSV, "wSWIFT"
    )

    # Merge wSWIFT balances.
    # These are liquid SWIFT balances, not staking balances.
    for key, balance in wswift_holders.items():

        if key not in combined:
            combined[key] = {
                "address": wswift_addresses[key],
                "balance": Decimal("0"),
                "liquidBalance": 0,
                "shares": "0"
            }

        raw_balance = balance * WEI

        if raw_balance != raw_balance.to_integral_value():
            raise ValueError(
                f"wSWIFT balance has more than 18 decimal places: {balance}"
            )

        combined[key]["balance"] += balance
        combined[key]["liquidBalance"] += int(raw_balance)

    # Sort by balance, highest first.
    sorted_list = sorted(
        combined.values(),
        key=lambda x: x["balance"],
        reverse=True
    )

    # Convert Decimal values to strings to preserve precision.
    output = [
        {
            "address": item["address"],
            "balance": format(item["balance"], "f"),
            "liquidBalance": str(item["liquidBalance"]),
            "shares": str(item["shares"])
        }
        for item in sorted_list
    ]

    # Preserve all original metadata.
    if isinstance(original_data, dict):

        output_data = {
            key: value
            for key, value in original_data.items()
            if key != "holders"
        }

        output_data["holders"] = output

    else:
        output_data = output

    with RICH_LIST.open("w", encoding="utf-8") as f:
        json.dump(output_data, f, indent=2)
        f.write("\n")

    print("\nFinished successfully!")
    print("-----------------------------------")
    print(f"Original entries: {len(original_list)}")
    print(f"wSWIFT holders:   {len(wswift_holders)}")
    print(f"Unique addresses: {len(output)}")
    print(f"Output:           {RICH_LIST}")


if __name__ == "__main__":
    main()
