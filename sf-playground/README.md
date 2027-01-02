# Talkies Salesforce playground

Salesforce is a copy of the Git log. This folder deploys the objects, the three Agentforce cards, the permission sets, and a draft agent. It does not include Data 360.

No org was available while this was built. The checks that did run are listed at the end. Deploy, Apex tests, bulk upsert, agent publish, and the chat cards still need your org.

Developer Edition allows 150 AI requests an hour, and Salesforce may end the org after 45 days without a login. Keep public consumer traffic on talkies.asmgkr.com. Git stays the record.

## What was wrong in the starter kit

- `Auditorium__c` description contained a raw `&`, so the object XML was not well-formed.
- Custom Lightning Type classes used `Decimal`, which Apex-based types do not support. Widths are now `Double`.
- Those classes were missing `@JsonAccess(serializable='always' deserializable='always')`.
- The hall query filtered `Picture_Verdict__c` and `Sound_Verdict__c`. SOQL cannot filter a long text area.
- Sharing was Read/Write. The objects are now Private. The agent permission set grants View All Records, because a Service agent runs as the agent user and respects that user's sharing.
- The hall card targeted Experience Cloud pages. Apex-based types are not supported there. The cards target `lightning__AgentforceOutput` only, and each type has an `enhancedWebChat` renderer.
- `Movie__c.Language__c` was wrong: one film can be logged in more than one language. Language is on `Screening__c`.
- The sync script used `hyd-devi-70mm`. The public dataset id is `devi-70mm`, and the CSV keeps that id. Hall specs come from the locked hall-spec list: PCX stays 98.6 ft and 101.6 ft, Devi is 81 ft, and a hall with no published width stays blank.
- The kit CSVs still contained two private phrases that the public dataset has since removed. `dist_csv` is regenerated from `data/screenings.public.json`.

Docs used for those fixes:

- [Apex-based custom Lightning types](https://developer.salesforce.com/docs/platform/lightning-types/guide/lightning-types-apex.html): supported types, `global` top-level classes, `@AuraEnabled`, `@JsonAccess`.
- [Core concepts](https://developer.salesforce.com/docs/platform/lightning-types/guide/lightning-types-core.html): `enhancedWebChat` is the Enhanced Chat v2 channel. Apex-based types are not supported in Experience Builder.
- [SOQL WHERE](https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_conditionexpression.htm): a long text area cannot be used in a filter.
- [Bulk API relationship headers](https://developer.salesforce.com/docs/atlas.en-us.api_asynch.meta/api_asynch/datafiles_csv_rel_field_header_row.htm): custom lookups use `Relationship__r.ExternalId__c`.
- [Agent execution context](https://help.salesforce.com/s/articleView?id=ai.agent_execution_data.htm&type=5): a Service agent runs as the agent user and respects that user's sharing.
- [Guest user record access](https://developer.salesforce.com/docs/platform/communities-dev/guide/communities-dev-give-guest-users-read-access-to-records.html): guest users need a guest sharing rule to read records. The chat cards do not query.

## Deploy

From the repository root, with the Salesforce CLI installed and your Developer Edition org authorized as `talkies`:

```bash
sf org login web --alias talkies --set-default
```

Turn on Einstein and Agentforce in Setup if they are off.

Create the agent user, then copy the username it prints:

```bash
sf org create agent-user --target-org talkies
```

In `sf-playground/force-app/main/default/aiAuthoringBundles/Talkies_Log/Talkies_Log.agent`, replace `replace-me@example.com` with that username. The compiler requires `default_agent_user` for a Service agent. The placeholder is not a real user.

Deploy the metadata:

```bash
cd sf-playground
sf project deploy start --source-dir force-app --target-org talkies --wait 20
```

Assign the system permission sets the agent user needs, then the Talkies permission set:

```bash
sf org assign permset --name AgentforceServiceAgentUser --on-behalf-of THE_USERNAME --target-org talkies
sf org assign permset --name Talkies_Agent_Access --on-behalf-of THE_USERNAME --target-org talkies
```

If your org uses `AgentforceServiceAgentBase` as well, assign that too. `sf org create agent-user` lists the permission sets it assigned.

Regenerate the CSVs from the public dataset and upsert in this order. Movies and auditoriums must exist before screenings, because the screening file looks them up by external ID.

```bash
cd ..
python3 sf-playground/scripts/sync_to_salesforce.py data/screenings.public.json sf-playground/dist_csv
sf data upsert bulk --sobject Movie__c --file sf-playground/dist_csv/movies.csv --external-id Title_Id__c --target-org talkies --wait 10
sf data upsert bulk --sobject Auditorium__c --file sf-playground/dist_csv/auditoriums.csv --external-id Auditorium_Id__c --target-org talkies --wait 10
sf data upsert bulk --sobject Screening__c --file sf-playground/dist_csv/screenings.csv --external-id Screening_Id__c --target-org talkies --wait 10
```

Run the Apex tests:

```bash
sf apex run test --class-names TalkiesLogTest --class-names HallCompareActionTest --class-names WatchRunActionTest --class-names ScreeningCardActionTest --target-org talkies --wait 10 --result-format human
```

Validate, publish, and activate the agent:

```bash
cd sf-playground
sf agent validate authoring-bundle --api-name Talkies_Log --target-org talkies
sf agent publish authoring-bundle --api-name Talkies_Log --target-org talkies
sf agent activate --api-name Talkies_Log --target-org talkies
```

In Agentforce Builder, open each action output and set the custom Lightning type: `c__hallCompare`, `c__watchRun`, `c__screeningCard`. Turn on Show in conversation. If an action was created before these Apex classes were updated, delete the action and create it again.

Connect the agent to an Enhanced Chat v2 deployment. After you change an action, a Lightning type, or the active agent version, republish the embedded service deployment. Lightning Web Security must be on.

The five demo prompts are in `agent/demo-prompts.md`.

## Guest user

Assign `Talkies_Guest_Access` to the site guest user. It grants read on the three objects and access to the Apex classes. The cards render the action output and do not query Salesforce. Guest users cannot be given View All Records. A guest read of these Private objects needs a guest sharing rule whose `guestUser` is that site's guest nickname. Create that rule in the org after the site exists. Do not put a guessed nickname in this repo.

## Checks that ran without an org

- Public dataset validator
- CSV regeneration and the sync tests
- XML well-formedness
- `sf project convert source`
- Apex type check with apex-ls, using API 68 standard and sObject types
- Agent Script parse and compile
- LWC Jest tests

## Checks that need the org

- Metadata deploy
- Apex tests and code coverage
- Bulk upsert, including the lookup columns
- Permission set assignment and a query as the agent user
- Agent publish, activation, and the five prompts
- Card rendering in Enhanced Chat v2
