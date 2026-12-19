# SwiftCash Rich List Generator

Python scripts used to generate `richlist.json`, combining legacy allocation data, BNB Chain liquid and staking balances, and wSWIFT holder balances.

## Requirements

- Python 3
- Legacy allocation data (`data_readable`)
- Claim bitmap data required by `build_richlist.py`
- Goldsky transfer history (fetched automatically)
- BscScan wSWIFT token holder CSV export

## Generation Order

Run the scripts in this order:

1. **`build_richlist.py`** – Builds the initial rich list from legacy allocations, excluding already-claimed allocations.
2. **`add_bnb_addresses.py`** – Reconstructs liquid and staking balances using Goldsky transfer events and adds BNB addresses to the rich list.
3. **`add_wswift_holders.py`** – Imports wSWIFT holder balances from the BscScan CSV and merges them into the rich list.
4. **`add_timestamp.py`** – Adds the current timestamp and converts the JSON into its final format.

Run each script using:

```bash
python build_richlist.py
python add_bnb_addresses.py
python add_wswift_holders.py
python add_timestamp.py
```

## Configuration

- `build_richlist.py`: Set `TOP_N` to `2150` to process the full legacy allocation list.
- `add_bnb_addresses.py`: Uses Goldsky to retrieve SWIFT transfer history. No manual CSV export is required.
- `add_wswift_holders.py`: Set `TOP_N = None` to import all holders from the wSWIFT CSV.

## Important Notes

- Run the scripts in the specified order.
- `add_bnb_addresses.py` maintains `bnb_transfer_history.json`, which stores the complete Goldsky transfer history and the last processed block number. Subsequent runs fetch only new transfers rather than downloading the entire history again.
- Commit `bnb_transfer_history.json` to the repository so future local or GitHub Actions runs can continue from the saved checkpoint.
- `add_bnb_addresses.py` uses `richlist_pre_bnb.json` as a backup of the legacy rich list before adding BNB addresses.
- `add_wswift_holders.py` uses `richlist_pre_wswift.json` as its baseline to prevent wSWIFT balances being added repeatedly.
- When regenerating the rich list from scratch, delete `richlist_pre_wswift.json` before running the wSWIFT script so it creates a fresh baseline.
- Keep the wSWIFT CSV available when running `add_wswift_holders.py`.
- Run `add_timestamp.py` only after all other scripts have finished. It converts the holder array into the final JSON structure.

## Output

The final `richlist.json` uses this structure:

```json
{
  "lastUpdated": "2026-12-19T11:13:00+11:00",
  "holders": [
    {
      "address": "0x...",
      "balance": "123456"
    }
  ]
}