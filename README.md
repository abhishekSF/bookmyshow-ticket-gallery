# Theatre gallery + Headless 360

Movie confirmation emails from one Gmail mailbox become a private `tickets.json`. The Salesforce adapter writes `Ticket__c` from that file. The React gallery reads `gallery.json`, a public copy with approved fields only.

Spec: [`plan.md`](plan.md).

## Layout

- `python-scraper/` — fetch, filter, parse, enrich, posters, export, export-gallery, dry-run, upsert
- `react-app/` — read-only gallery
- `shared-config/ticket_helpers.py` — record shape, IST dates, Salesforce payload
- `shared-config/public_tickets.py` — the allow-list for public fields
- `python-scraper/data/tickets.json` — full private records, gitignored
- `react-app/public/gallery.json` — public fields only, committed
- `python-scraper/tests/fixtures/sample_tickets.json` — made-up full records for tests and demos

## Setup

```bash
cp .env.example .env
# fill Gmail desktop OAuth client, optional TMDb, optional Salesforce Connected App
cd python-scraper
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python setup_gmail_oauth.py          # gmail.readonly only
```

Ollama is optional and local (`llama3.1:8b` or `qwen2.5:7b-instruct`). Salesforce needs a Dev Org `Ticket__c` object with `Booking_Id__c` as an External ID, then `python setup_salesforce_oauth.py`.

## Fetch → parse → gallery

Stages run alone. Raw mail is stored under `python-scraper/data/raw_emails/<message-id>.json`.

```bash
cd python-scraper
python main_scraper.py fetch
python main_scraper.py filter
python main_scraper.py parse
python main_scraper.py enrich      # no-op if Ollama is down; never edits factual fields
python main_scraper.py posters     # TMDb by title; miss = fallback art
python main_scraper.py export      # private tickets.json + review.json
python main_scraper.py export-gallery   # public gallery.json
```

Or `python main_scraper.py pipeline --fetch`, then `export-gallery`. The pipeline never updates the gallery by itself.

Export writes `python-scraper/data/tickets.json` (complete and incomplete) and `python-scraper/data/review.json` (incomplete only). Everything in `data/` is gitignored. Inside this repo, export refuses any other path, including one set by `TICKETS_JSON`, `REVIEW_JSON`, `--tickets` or `--review`. Outside the repo, keeping the file private is up to you.

If your `.env` still has `TICKETS_JSON=../react-app/public/tickets.json`, change it to `./data/tickets.json`.

## What the gallery publishes

`react-app/public/gallery.json` is committed to a public repo and loaded by the browser. `export-gallery` writes these fields and nothing else:

| Public field | Comes from |
| --- | --- |
| `title` | `movie_title` |
| `hall` | `cinema_name` |
| `auditorium`, `format`, `picture_verdict`, `sound_verdict`, `source_type` | same name |
| `date` | date only; `14 Feb` when the email has no year |
| `row_zone` | same name; `front`, `middle` or `back` only |
| `evidence_status` | same name; `confirmed`, `claimed` or `planned` only |
| `poster_url` | same name; TMDb images only |

Show time, price, ticket count, companions, city, blurb, booking ID, seat, message ID, phone, email, QR and payment data stay private. So does any field added later, until someone adds it to `PUBLIC_FIELDS`.

A public field is also left empty when its text looks private, for example a title that picked up a seat or booking ID from the email. The command prints which field it left empty. These checks catch known patterns, so look over the `gallery.json` diff before you commit it.

The parser does not produce `auditorium`, `format`, `row_zone`, the verdicts, `evidence_status` or `source_type` yet. They stay `null`; nothing guesses them from the seat or email.

To rebuild the sample gallery: `python main_scraper.py export-gallery --tickets tests/fixtures/sample_tickets.json`.

## Run the gallery

```bash
cd react-app
npm install
npm run dev
```

Gallery: year / cinema filters, sort, dark-gradient film icon when `poster_url` is missing.

## Salesforce dry-run and confirm

The write adapter reads the private `tickets.json` only. It never reads Gmail or `gallery.json`.

```bash
cd python-scraper
python main_scraper.py dry-run
python main_scraper.py upsert              # prints dry-run, writes nothing
python main_scraper.py upsert --confirm    # complete records only
```

Dry-run layout:

```
Dry-run summary
---------------
Total tickets:      18
Complete:           16
Incomplete:          2
Would create:       14
Would update:        2
Would skip:          2
```

`--confirm` cannot push `complete: false`. Missing booking IDs are `BMS_MISSING_<source_message_id>` and stay incomplete. Headless 360 PATCH by `Booking_Id__c` runs first; REST sObject upsert is the fallback. There is no local sync file.

`Show_Date_Text__c` is always the raw string. `Show_Date__c` is set only when `show_date_iso` is a confident `+05:30` datetime. Year is never taken from Gmail received time.

## Tableau stretch

```bash
python main_scraper.py tableau
```

Writes `python-scraper/data/tableau.csv` for Tableau Public. It follows the gallery's rules, plus city: no booking IDs, seats, message IDs, show times, prices or ticket counts.

## Tests

```bash
cd python-scraper
pytest tests -q
```

The lock tests prove: ISO includes `+05:30`, a dateless year is not filled from Gmail received time, and `--confirm` refuses `complete: false`. The public export tests prove that unknown fields cannot reach `gallery.json` and that full records only go to private paths.

## Secrets

Stay in `.env` or gitignored `tokens/`. Gmail scope is readonly. Connected App: `Ticket__c` create and update. Ollama stays on localhost.
