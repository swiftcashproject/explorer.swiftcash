# SwiftCash Rich List Generator

Python scripts used to generate `richlist.json`, combining legacy allocation data, BNB Chain liquid and staking balances, and wSWIFT holder balances.

## Requirements

- Python 3
- Legacy allocation data (`data_readable`)
- Claim bitmap data required by `build_richlist.py`
- Goldsky API access (used automatically to retrieve new BNB transfer events)
- BscScan wSWIFT token holder CSV export

## Generation Order

Run the scripts in this order:

1. **`build_richlist.py`** – Builds the initial rich list from legacy allocations, excluding already-claimed allocations.
2. **`add_bnb_addresses.py`** – Imports and incrementally processes BNB Chain transfer events, calculates liquid and staking balances, and merges BNB addresses into the rich list. Also adds the latest processed block and current UTC timestamp.
3. **`add_wswift_holders.py`** – Imports wSWIFT holder balances from the BscScan CSV and adds them to both the liquid and total balances.

Run each script using:

```bash
python build_richlist.py
python add_bnb_addresses.py
python add_wswift_holders.py
```

## Configuration

- `build_richlist.py`: Set `TOP_N` to `2150` to process the full legacy allocation list.
- `add_bnb_addresses.py`: Uses Goldsky to retrieve new SWIFT transfer events. No manual CSV export is required.
- `add_wswift_holders.py`: Set `TOP_N = None` to import all holders from the wSWIFT CSV.

## Important Notes

- Run the scripts in the specified order.
- `add_bnb_addresses.py` uses the committed `src/data/richlist.json` as its previous-state source. It reads `latestBlock`, staking pool information, and individual BNB holders' `liquidBalance` and `shares` to continue processing incrementally.
- Only new BNB transfer events after the saved checkpoint are fetched. The complete transfer history is no longer stored or required.
- Commit the updated `src/data/richlist.json` so future local or GitHub Actions runs can continue from the saved checkpoint.
- `add_bnb_addresses.py` uses `richlist_pre_bnb.json` as a backup of the legacy rich list before adding BNB addresses.
- `add_wswift_holders.py` uses `richlist_pre_wswift.json` as its baseline to prevent wSWIFT balances from being added repeatedly.
- When regenerating the rich list from scratch, remove the relevant baseline files before running the scripts so fresh baselines are created.
- Keep the wSWIFT CSV available when running `add_wswift_holders.py`.
- `lastUpdated` is generated automatically by `add_bnb_addresses.py`. There is no separate timestamp script.

## Output

The final `richlist.json` uses this structure:

```json
{
  "lastUpdated": "2026-12-30T00:00:00+00:00",
  "latestBlock": 12345678,
  "staking": {
    "poolBalance": "123456000000000000000",
    "totalShares": "123456000000000000000"
  },
  "holders": [
    {
      "address": "0x...",
      "balance": "123456",
      "liquidBalance": "123456000000000000000",
      "shares": "0"
    }
  ]
}
```

- `lastUpdated`: UTC timestamp of the latest successful BNB rich-list update.
- `latestBlock`: Last processed BNB Chain block checkpoint.
- `staking`: Current staking pool balance and total shares, in raw token units.
- `holders`: Combined holder list, sorted by total balance.
- `balance`: Total liquid and staked balance, in human-readable SWIFT units.
- `liquidBalance`: Liquid balance in raw token units (18 decimals).
- `shares`: Holder's staking shares in raw units.
