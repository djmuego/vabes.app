# Composed Vabes candidate acceptance checklist

**Waiting on the release owner.** The latest BOARD checkpoint at 18:45 Singapore time still requires a complete composed package, its disposable target and a verified rollback. These three identities must be bound in one approval for the same candidate.

| Required entry | Evidence already available | Exact entry still needed |
| --- | --- | --- |
| Composed build | Installed reference 7.3.2 client `a159b5963b7d` and source HTML SHA-256 `ccd1cb9ff3cc2416b8e2aeb56bd7e958254bb7afddc627b8a3a5ab85c07cfbca`. BOARD records verified partial lane overlay ZIP `c20435eb`. | Owner-approved complete artifact ID and manifest SHA-256, including effective HTML and monitor hashes and the selected overlays. |
| Disposable instance | Menu-only preview at `http://127.0.0.1:17862/open`, build `preview-d48976fa`, manifest `acdcb4c96b176cfd20a6bcfa5618e4af28bed5bef802d7881ac9b0aab0deeb56`. | Exact isolated origin and build/status receipt for the approved composition, with two synthetic projects and a module in the first. |
| Verified rollback | Menu-only rollback SHA-256 `917e2808db304dbc1161bccec588e766043256e542a99a8b046528c72894a18c`. | Known-good artifact ID and digest covering the composed candidate, plus the verified restore receipt. |
| Browser slot | Latest direct check showed 4.25 GB free and one free slot. | Recheck at launch and acquire the documented machine slot with at least 4 GB free. |

## Focused run after handoff

1. Confirm the approved manifest, rollback receipt and build returned by the disposable instance. Use one fresh Edge profile at 820 px. Keep requests within the fixture origin and intercept or block writes.
2. Follow a legacy Plan link in the first project, open a module and reload. Confirm the same project, module and hash. Switch to the second project, open Reviews and confirm that the previous module context is cleared. Follow browser Back through the intervening history entries to the first module and record the restored state and actual focused element.
3. Record the build, manifest digest, viewport, before/after hashes, visible focus, and any page errors. Close the test profile and release the acquired slot.

The [installed build receipt](../../../.tmp/installed-ui-served-parity-1121/receipt.json) and [isolated preview smoke](../../../.tmp/embedded-browser-smoke-1121/evidence.json) cover distinct inputs. The preview passed HTTP reload and cross-project route replay in Node, including the request to focus Reviews. Actual browser focus on the composed candidate remains open.

**Next shift:** Use the release owner's single BOARD handoff binding the composed manifest, disposable origin and verified rollback to start this focused run.
