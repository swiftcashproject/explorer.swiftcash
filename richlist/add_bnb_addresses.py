
import json
import re
import shutil
import urllib.request
from decimal import Decimal
from pathlib import Path

# Configuration
GOLDSKY_ENDPOINT = (
    "https://api.goldsky.com/api/public/project_cmx6q83lig1bp01w2bx344sex/"
    "subgraphs/swiftcash-data/1.0.0/gn"
)

STAKING = "0x5549ed1e008fed5d7f242c60b524509e74dda5ec"
ZERO = "0x0000000000000000000000000000000000000000"

PAGE_SIZE = 1000
MAX_TRANSFERS = 200000

RICH_LIST_FILE = Path("richlist.json")
BACKUP_FILE = Path("richlist_pre_bnb.json")
HISTORY_FILE = Path("bnb_transfer_history.json")

DECIMALS = 18
BASE = 10 ** DECIMALS


def query_graph(query):
    payload = json.dumps({"query": query}).encode("utf-8")

    request = urllib.request.Request(
        GOLDSKY_ENDPOINT,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0",
            "Origin": "https://swiftcash.cc",
            "Referer": "https://swiftcash.cc/",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            result = json.loads(response.read().decode("utf-8"))

            if "errors" in result:
                raise RuntimeError(
                    f"Goldsky GraphQL errors: {result['errors']}"
                )

            return result.get("data", {})

    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(
            f"Goldsky HTTP {error.code}: {body}"
        ) from error


def format_units(value):
    whole = value // BASE
    fraction = str(value % BASE).zfill(DECIMALS).rstrip("0")

    return str(whole) + ("." + fraction if fraction else "")


def log_index_from_id(event_id):
    match = re.search(r"[-_](\d+)$", str(event_id or ""))
    return int(match.group(1)) if match else None


def sort_events(events):
    def event_key(event):
        log_index = log_index_from_id(event["id"])

        return (
            int(event["block_number"]),
            int(event["timestamp_"]),
            str(event.get("transactionHash_", "")).lower(),
            (0, log_index) if log_index is not None else (
                1, str(event.get("id", ""))
            )
        )

    events.sort(key=event_key)


def fetch_transfers(start_block=None):
    events = []
    skip = 0

    while True:
        print(f"Fetching transfers... {len(events):,} retrieved")

        where_clause = (
            f", where: {{block_number_gte: {start_block}}}"
            if start_block is not None
            else ""
        )

        query = f"""
        query {{
            transfers(
                first: {PAGE_SIZE},
                skip: {skip},
                orderBy: block_number,
                orderDirection: asc
                {where_clause}
            ) {{
                id
                block_number
                transactionHash_
                timestamp_
                from
                to
                value
            }}
        }}
        """

        data = query_graph(query)
        page = data.get("transfers", [])

        if not page:
            break

        events.extend(page)

        if len(page) < PAGE_SIZE:
            break

        skip += len(page)

        if skip > MAX_TRANSFERS:
            raise RuntimeError(
                "Safety limit reached: more than 200,000 transfers."
            )

    if start_block is None and not events:
        raise RuntimeError("Goldsky returned no transfer events.")

    return events


def load_transfer_history():
    if not HISTORY_FILE.exists():
        print("No transfer history database found.")
        print("A complete history download will be performed.")
        return [], None

    print(f"Loading transfer history from {HISTORY_FILE}...")

    with HISTORY_FILE.open("r", encoding="utf-8") as file:
        database = json.load(file)

    if not isinstance(database, dict):
        raise ValueError("Invalid transfer history database.")

    events = database.get("transfers")
    last_block = database.get("lastProcessedBlock")

    if not isinstance(events, list) or not events:
        raise ValueError(
            "Transfer history database is missing its transfers."
        )

    if not isinstance(last_block, int):
        raise ValueError(
            "Transfer history database has an invalid block checkpoint."
        )

    max_saved_block = max(
        int(event["block_number"]) for event in events
    )

    if max_saved_block != last_block:
        raise ValueError(
            "Transfer history checkpoint does not match its saved events."
        )

    print(f"Saved transfer events: {len(events):,}")
    print(f"Last processed block: {last_block:,}")

    return events, last_block


def save_transfer_history(events):
    if not events:
        raise RuntimeError("Cannot save an empty transfer history.")

    last_block = max(int(event["block_number"]) for event in events)

    database = {
        "lastProcessedBlock": last_block,
        "transfers": events,
    }

    temporary_file = HISTORY_FILE.with_suffix(".tmp")

    with temporary_file.open("w", encoding="utf-8") as file:
        json.dump(database, file, indent=2)
        file.write("\n")

    temporary_file.replace(HISTORY_FILE)

    print(f"Transfer history saved: {len(events):,} events")
    print(f"Updated checkpoint: block {last_block:,}")


def merge_transfer_events(existing_events, new_events):
    """Merge events without introducing duplicates."""

    merged = {}
    
    for event in existing_events:
        merged[event["id"]] = event

    previous_count = len(merged)

    for event in new_events:
        merged[event["id"]] = event

    events = list(merged.values())
    sort_events(events)

    added = len(events) - previous_count

    print(f"New transfer events added: {added:,}")
    print(f"Total saved transfer events: {len(events):,}")

    if len(events) > MAX_TRANSFERS:
        raise RuntimeError(
            "Safety limit reached: more than 200,000 saved transfers."
        )

    return events


def calculate_liquid_balances(events):
    """Reconstruct ordinary SWIFT balances from Transfer events."""

    balances = {}

    for event in events:
        sender = event["from"].lower()
        recipient = event["to"].lower()
        amount = int(event["value"])

        # Exclude the staking contract from ordinary holder balances.
        if sender != ZERO and sender != STAKING:
            balances[sender] = balances.get(sender, 0) - amount

        if recipient != ZERO and recipient != STAKING:
            balances[recipient] = balances.get(recipient, 0) + amount

    # Check that the transfer history produces valid balances.
    for address, balance in balances.items():
        if balance < 0:
            raise RuntimeError(
                f"Negative reconstructed balance for {address}. "
                "Check transfer history and event ordering."
            )

    return {
        address: balance
        for address, balance in balances.items()
        if balance > 0
    }


def calculate_staking_balances(events):
    """Reconstruct staking shares and their current underlying balances."""

    pool_balance = 0
    total_shares = 0
    shares_by_wallet = {}

    for event in events:
        sender = event["from"].lower()
        recipient = event["to"].lower()
        amount = int(event["value"])

        # Deposits and interest minted into the staking pool.
        if recipient == STAKING:
            if sender != ZERO:
                minted_shares = (
                    amount
                    if total_shares == 0
                    else (
                        amount * total_shares // pool_balance
                        if pool_balance else 0
                    )
                )

                if minted_shares == 0:
                    raise RuntimeError(
                        "Deposit produced zero shares or pool balance "
                        "was zero. Check event ordering."
                    )

                shares_by_wallet[sender] = (
                    shares_by_wallet.get(sender, 0) + minted_shares
                )

                total_shares += minted_shares

            pool_balance += amount

        # Withdrawals from the staking pool.
        if sender == STAKING:
            if recipient != ZERO:
                wallet_shares = shares_by_wallet.get(recipient, 0)

                if (
                    wallet_shares == 0
                    or total_shares == 0
                    or pool_balance == 0
                ):
                    raise RuntimeError(
                        "Withdrawal found without a matching "
                        "reconstructed staking position."
                    )

                withdraw_all_amount = (
                    wallet_shares * pool_balance // total_shares
                )

                normal_withdraw_burn = (
                    amount * total_shares + pool_balance - 1
                ) // pool_balance

                if amount == withdraw_all_amount:
                    if normal_withdraw_burn != wallet_shares:
                        raise RuntimeError(
                            "Ambiguous withdrawal: transfer events alone "
                            "cannot distinguish withdrawAll() from "
                            "withdraw(amount)."
                        )

                    shares_burned = wallet_shares
                else:
                    shares_burned = normal_withdraw_burn

                if shares_burned > wallet_shares:
                    raise RuntimeError(
                        "Withdrawal would burn more shares than owned."
                    )

                shares_by_wallet[recipient] -= shares_burned
                total_shares -= shares_burned

            pool_balance -= amount

    if pool_balance < 0 or total_shares < 0:
        raise RuntimeError("Invalid reconstructed staking pool.")

    # Calculate each address's current underlying staking balance.
    balances = {}

    for address, shares in shares_by_wallet.items():
        if shares <= 0:
            continue

        staked_balance = (
            shares * pool_balance // total_shares
            if total_shares else 0
        )

        if staked_balance > 0:
            balances[address] = staked_balance

    return balances, pool_balance, total_shares


def update_richlist(bnb_balances):
    if not RICH_LIST_FILE.exists():
        raise FileNotFoundError(
            "richlist.json does not exist. Run build_richlist.py first."
        )

    # Back up the original legacy rich list.
    shutil.copy2(RICH_LIST_FILE, BACKUP_FILE)

    with BACKUP_FILE.open("r", encoding="utf-8") as file:
        entries = json.load(file)

    if not isinstance(entries, list):
        raise ValueError("richlist.json must contain a JSON array.")

    # Append BNB addresses with their combined liquid and staked balances.
    for address, balance in bnb_balances.items():
        entries.append({
            "address": address,
            "balance": format_units(balance)
        })

    # Sort by balance, highest first.
    entries.sort(
        key=lambda item: Decimal(item["balance"]),
        reverse=True
    )

    # Write updated rich list.
    with RICH_LIST_FILE.open("w", encoding="utf-8") as file:
        json.dump(entries, file, indent=2)
        file.write("\n")

    return len(entries)


def main():
    # Load the existing database, if available.
    events, last_block = load_transfer_history()

    if last_block is None:
        print("\nFetching complete Goldsky transfer history...")
        new_events = fetch_transfers()
    else:
        print(
            f"\nFetching transfers from block {last_block:,} onward..."
        )
        new_events = fetch_transfers(start_block=last_block)

    print(f"Retrieved {len(new_events):,} new transfer records.")

    # Merge new events with the existing database.
    events = merge_transfer_events(events, new_events)

    # Reconstruct balances from the complete event history.
    print("\nReconstructing ordinary SWIFT balances...")
    liquid_balances = calculate_liquid_balances(events)

    print("Reconstructing staking positions...")
    staking_balances, pool_balance, total_shares = (
        calculate_staking_balances(events)
    )

    # Combine liquid and staked balances for each BNB address.
    bnb_balances = liquid_balances.copy()

    for address, balance in staking_balances.items():
        bnb_balances[address] = (
            bnb_balances.get(address, 0) + balance
        )

    # Update the Rich List first.
    total_entries = update_richlist(bnb_balances)

    # Save the database and checkpoint only after successful reconstruction
    # and Rich List update.
    save_transfer_history(events)

    print()
    print("Rich list successfully updated.")
    print(f"Liquid SWIFT addresses: {len(liquid_balances):,}")
    print(f"Active staking addresses: {len(staking_balances):,}")
    print(f"Total unique BNB addresses: {len(bnb_balances):,}")
    print(f"Staking pool balance: {format_units(pool_balance)} SWIFT")
    print(f"Total rich list entries: {total_entries:,}")
    print(f"Backup: {BACKUP_FILE}")
    print(f"Output: {RICH_LIST_FILE}")
    print(f"Database: {HISTORY_FILE}")


if __name__ == "__main__":
    main()
