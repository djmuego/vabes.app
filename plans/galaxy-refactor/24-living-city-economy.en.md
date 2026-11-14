# Living city: functional behavior contract

## Product rule

The city mirrors real project state while its social scenes remain explicitly fictional. A provider token is a metered cost, never a reward or in-world balance. No character action may launch a cycle, alter a model quota, approve work, or change project readiness. The user can mute and reduce motion independently.

## City credits

- Introduce a separate bounded `cityCredits` ledger. A credit grant requires a verified module/result identifier from the project method, not chat text, elapsed time, estimated readiness, or a mere cycle start.
- Persist `{eventId, projectKey, resultId, delta, kind, at}` and reject duplicate result IDs. The UI must expose its evidence and show unknown/unavailable when validation is missing.
- Shops may spend credits on cosmetic garden and city variants only. Keep a journal and a reset path. No automatic purchase or paid provider call.
- Fictional teasing, lost ice cream, gifts, performer visits, and reconciliation never subtract credits unless the owner explicitly chooses a cosmetic purchase.

## Functional places

| Place | Real function | Visible scene |
| --- | --- | --- |
| Knowledge building | Open the published Knowledge Library entry for the selected project or role | A hero carries a card to another hero; both show the source title |
| Kiosk | Show city credits, evidence, and cosmetic catalog | A bounded purchase/receipt scene after owner selection |
| Garden | Show actual watering/work event status and chosen garden variant | Sprinkler/misting only when the corresponding event or owner preview exists |
| Workshop and crane | Reflect reported project readiness and active construction signal | Growth and short crane motion; unknown readiness stays neutral |
| Stage/club | Owner-invoked celebration or a genuine rest signal | Human dancer in a red dress performs briefly; characters cheer, then leave |

## Character scene state

Use short, seeded scenes with per-character memory and cooldowns: greeting, helpful exchange, small gift, ice-cream misunderstanding, apology, and a later harmless toy water-pistol gag. Each scene has arrival, action, response, exit, and captions. Minion-like chatter uses distinct call/answer turns from the approved voice bank, rate limits, user sound preference, and visible subtitles. No real theft, weapons, productivity claim, or financial charge is implied.

## Acceptance for the next implementation slice

1. A verified result grants exactly once and a reload keeps the ledger.
2. Missing evidence yields no credits and no fake percentage.
3. A shop purchase changes only a cosmetic preference and shows a receipt.
4. Project and idle heroes keep separate paths, never obscure work cards, and stop animation/audio under reduced motion or mute.
5. New scenes are event driven, bounded, and use the same observable behavior on desktop and narrow screens.
