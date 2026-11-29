# Token Radar r3 — snapshot measurements

Source: `/home/hatch/workspace/makefun/token-radar-01-kit/input/snapshot.json`
Snapshot: `as_of=2026-11-14`, `floor_usd=$50,000,000`.

## Coverage

- Total protocols: **758**.
- Live-token records (CoinGecko id or symbol present): **416**.
- Pre-token records (both token identifiers null): **342**.
- Live-token records with positive mcap and TVL (model-fit eligible): **128**.
- Live-token records missing positive mcap or TVL: **288**.
- Watchlist: **40** slugs; all present: **true**.
- Dated records: **645**; missing `listed_at`: **113**; range: **2021-10-20 to 2026-11-12**.

## Categories

| Category | Total | Pre-token | Live-token | Fit n | Median mcap/TVL | Ratio p10 | Ratio p90 |
|---|---:|---:|---:|---:|---:|---:|---:|
| AI Agents | 2 | 0 | 2 | 2 | 0.6047 | 0.3779 | 0.8314 |
| Algo-Stables | 2 | 0 | 2 | 0 | n/a | n/a | n/a |
| Anchor BTC | 4 | 2 | 2 | 0 | n/a | n/a | n/a |
| Basis Trading | 21 | 8 | 13 | 7 | 0.6544 | 0.1402 | 15.1372 |
| Bridge | 55 | 28 | 27 | 6 | 0.5567 | 0.0299 | 1.5651 |
| Canonical Bridge | 32 | 15 | 17 | 8 | 0.7464 | 0.2218 | 5.3679 |
| CDP | 20 | 10 | 10 | 3 | 0.1687 | 0.0401 | 0.2305 |
| CDP Manager | 2 | 1 | 1 | 0 | n/a | n/a | n/a |
| CeDeFi | 3 | 2 | 1 | 0 | n/a | n/a | n/a |
| CEX | 56 | 42 | 14 | 9 | 0.0748 | 0.0230 | 14.2405 |
| Chain | 8 | 5 | 3 | 1 | 3.0264 | 3.0264 | 3.0264 |
| Collateral Management | 1 | 0 | 1 | 1 | 12.1602 | 12.1602 | 12.1602 |
| Collateral Markets | 1 | 1 | undefined | 0 | n/a | n/a | n/a |
| Cross Chain Bridge | 7 | 1 | 6 | 4 | 1.2205 | 0.2076 | 3.1956 |
| Crypto Card Issuer | 2 | 1 | 1 | 0 | n/a | n/a | n/a |
| Decentralized AI | 1 | 0 | 1 | 1 | 2.0604 | 2.0604 | 2.0604 |
| Decentralized BTC | 3 | 2 | 1 | 0 | n/a | n/a | n/a |
| Derivatives | 26 | 13 | 13 | 2 | 2.1619 | 1.5335 | 2.7902 |
| Dexs | 99 | 26 | 73 | 11 | 0.3424 | 0.0500 | 3.0412 |
| DOR | 1 | 0 | 1 | 1 | 0.0898 | 0.0898 | 0.0898 |
| Dual-Token Stablecoin | 4 | 2 | 2 | 1 | 0.0316 | 0.0316 | 0.0316 |
| Farm | 5 | 3 | 2 | 0 | n/a | n/a | n/a |
| Governance Incentives | 2 | 1 | 1 | 0 | n/a | n/a | n/a |
| Indexes | 6 | 1 | 5 | 3 | 0.1477 | 0.0707 | 1.6812 |
| Insurance | 2 | 1 | 1 | 0 | n/a | n/a | n/a |
| Interest Rate Derivatives | 1 | 1 | undefined | 0 | n/a | n/a | n/a |
| Launchpad | 4 | 0 | 4 | 1 | 0.1306 | 0.1306 | 0.1306 |
| Lending | 75 | 16 | 59 | 15 | 0.1324 | 0.0119 | 3.4954 |
| Leveraged Farming | 6 | 2 | 4 | 1 | 0.1725 | 0.1725 | 0.1725 |
| Liquid Restaking | 9 | 3 | 6 | 2 | 0.1828 | 0.0529 | 0.3126 |
| Liquid Staking | 78 | 38 | 40 | 9 | 0.0406 | 0.0115 | 0.6386 |
| Liquidity Manager | 8 | 3 | 5 | 1 | 0.0150 | 0.0150 | 0.0150 |
| NFT Marketplace | 1 | 0 | 1 | 1 | 2.0017 | 2.0017 | 2.0017 |
| Onchain Capital Allocator | 29 | 20 | 9 | 2 | 0.0125 | 0.0072 | 0.0178 |
| Options | 3 | 0 | 3 | 1 | 1.5145 | 1.5145 | 1.5145 |
| Options Vault | 1 | 1 | undefined | 0 | n/a | n/a | n/a |
| OTC Marketplace | 1 | 1 | undefined | 0 | n/a | n/a | n/a |
| Payments | 3 | 1 | 2 | 2 | 0.1813 | 0.1482 | 0.2144 |
| Prediction Market | 3 | 2 | 1 | 1 | 400.2045 | 400.2045 | 400.2045 |
| Privacy | 4 | 1 | 3 | 3 | 0.9691 | 0.2210 | 1.5016 |
| Reserve Currency | 1 | 0 | 1 | 0 | n/a | n/a | n/a |
| Restaked BTC | 3 | 2 | 1 | 0 | n/a | n/a | n/a |
| Restaking | 6 | 2 | 4 | 2 | 0.0246 | 0.0189 | 0.0304 |
| Risk Curators | 39 | 34 | 5 | 1 | 2.9747 | 2.9747 | 2.9747 |
| RWA | 33 | 16 | 17 | 9 | 0.2748 | 0.0728 | 0.8971 |
| Stablecoin Issuer | 1 | 0 | 1 | 0 | n/a | n/a | n/a |
| Stablecoin Wrapper | 2 | 2 | undefined | 0 | n/a | n/a | n/a |
| Staking Pool | 11 | 6 | 5 | 2 | 0.0018 | 0.0009 | 0.0027 |
| Synthetics | 3 | 0 | 3 | 0 | n/a | n/a | n/a |
| Token Locker | 5 | 0 | 5 | 2 | 9.5204 | 1.9562 | 17.0846 |
| Uncollateralized Lending | 1 | 1 | undefined | 0 | n/a | n/a | n/a |
| Yield | 39 | 16 | 23 | 9 | 0.1914 | 0.0321 | 1.0121 |
| Yield Aggregator | 23 | 9 | 14 | 4 | 0.1510 | 0.0371 | 0.4109 |
| **All live-token** | **758** | **342** | **416** | **128** | **0.2138** | **0.0146** | **2.9555** |

## Chains

There are **303** distinct chain names across **3826** protocol-chain memberships. Counts include multi-chain protocols once per chain.

| Chain | Protocols | Chain | Protocols |
|---|---:|---|---:|
| Ethereum | 424 | Arbitrum | 188 |
| Binance | 178 | Base | 176 |
| Solana | 152 | Avalanche | 125 |
| Polygon | 122 | Optimism | 117 |
| Bitcoin | 105 | Hyperliquid L1 | 71 |
| Monad | 62 | Tron | 57 |
| Robinhood Chain | 50 | Linea | 48 |
| Plasma | 46 | Sonic | 46 |
| Sui | 45 | Ripple | 43 |
| Fantom | 42 | Mantle | 42 |
| Scroll | 39 | Berachain | 36 |
| xDai | 34 | Arc | 31 |
| Cardano | 30 | Celo | 30 |
| zkSync Era | 30 | TON | 29 |
| Unichain | 29 | Sei | 27 |
| Flare | 25 | Stellar | 25 |
| X Layer | 25 | Doge | 24 |
| Litecoin | 24 | Aptos | 23 |
| Near | 23 | Blast | 21 |
| Kava | 21 | Cronos | 20 |
| Hemi | 20 | Katana | 20 |
| Moonbeam | 20 | Plume Mainnet | 20 |
| Klaytn | 18 | Metis | 18 |
| Polygon zkEVM | 18 | RSK | 18 |
| Algorand | 17 | Fraxtal | 17 |
| Starknet | 17 | Ink | 16 |
| Manta | 16 | Mode | 15 |
| Aurora | 14 | BOB | 14 |
| CORE | 14 | Hedera | 14 |
| Moonriver | 14 | Polkadot | 14 |
| Op_Bnb | 13 | Stable | 13 |
| World Chain | 13 | Astar | 12 |
| Harmony | 12 | MegaETH | 12 |
| Taiko | 12 | Tempo | 12 |
| Etherlink | 11 | Morph | 11 |
| TAC | 11 | XDC | 11 |
| Cosmos | 10 | Filecoin | 10 |
| Injective | 10 | Soneium | 10 |
| Boba | 9 | BSquared | 9 |
| EOS | 9 | OKExChain | 9 |
| Telos | 9 | Bittensor | 8 |
| Elysium Kinetiq | 8 | Evmos | 8 |
| Fuse | 8 | Heco | 8 |
| Ronin | 8 | Zcash | 8 |
| ZetaChain | 8 | 0G | 7 |
| Bitcoincash | 7 | Bitlayer | 7 |
| EthereumClassic | 7 | Lisk | 7 |
| Oasis | 7 | Pharos | 7 |
| Zircuit | 7 | Abstract | 6 |
| ApeChain | 6 | Arbitrum Nova | 6 |
| Celestia | 6 | Chiliz | 6 |
| Conflux | 6 | Merlin | 6 |
| Osmosis | 6 | Stacks | 6 |
| Tezos | 6 | Citrea | 5 |
| Dogechain | 5 | dYdX | 5 |
| ICP | 5 | Kucoin | 5 |
| Nibiru | 5 | Proton | 5 |
| Pulse | 5 | Saga | 5 |
| Swellchain | 5 | Terra | 5 |
| Thorchain | 5 | ThunderCore | 5 |
| zkLink | 5 | Babylon Genesis | 4 |
| Bittorrent | 4 | Canto | 4 |
| Corn | 4 | Dash | 4 |
| Elrond | 4 | Goat | 4 |
| Milkomeda | 4 | Peaq | 4 |
| Qubic | 4 | Somnia | 4 |
| Story | 4 | Vana | 4 |
| XPLA | 4 | Zora | 4 |
| Arweave | 3 | Bifrost Network | 3 |
| Bittensor EVM | 3 | Botanix | 3 |
| Canton | 3 | Eclipse | 3 |
| Flow | 3 | Fluent | 3 |
| HashKey Chain | 3 | Immutable zkEVM | 3 |
| IoTeX | 3 | Kaspa | 3 |
| Kusama | 3 | LightLink | 3 |
| Mantra | 3 | Mezo | 3 |
| Mina | 3 | Plume | 3 |
| Provenance | 3 | REI | 3 |
| RISE | 3 | Sophon | 3 |
| Terra2 | 3 | TomoChain | 3 |
| VeChain | 3 | WEMIX | 3 |
| ZIGChain | 3 | ADI | 2 |
| Agoric | 2 | Akash | 2 |
| Aleo | 2 | Alephium | 2 |
| Allora | 2 | Bahamut | 2 |
| BandChain | 2 | Bifrost | 2 |
| BOT Chain | 2 | BSV Blockchain | 2 |
| CLV | 2 | Cronos zkEVM | 2 |
| Cube | 2 | Dymension | 2 |
| EthereumPoW | 2 | Europa | 2 |
| Fetch Hub | 2 | Fogo | 2 |
| Gravity | 2 | HAQQ | 2 |
| HydraDX | 2 | Initia | 2 |
| Kardia | 2 | LUKSO | 2 |
| MemeCore | 2 | Mint | 2 |
| Neo3 | 2 | Nervos | 2 |
| Neutron | 2 | Noble | 2 |
| Odyssey | 2 | Ontology | 2 |
| Pi Network | 2 | Rayls | 2 |
| re.al | 2 | Redbelly | 2 |
| Shibarium | 2 | Shiden | 2 |
| smartBCH | 2 | Supra | 2 |
| Syscoin | 2 | Umee | 2 |
| Velas | 2 | Wanchain | 2 |
| XION | 2 | XRPL EVM | 2 |
| Zilliqa | 2 | Acala | 1 |
| AirDAO | 1 | Anubis | 1 |
| Apex Fusion | 1 | Archway | 1 |
| Astar zkEVM | 1 | Aura Network | 1 |
| BEVM | 1 | BEVM Canary | 1 |
| Bitgert | 1 | Bitkub | 1 |
| Bitrock | 1 | Boba_Avax | 1 |
| Boba_Bnb | 1 | Carbon | 1 |
| Casper | 1 | Chainflip | 1 |
| Chihuahua | 1 | Codex | 1 |
| Constellation | 1 | Coti | 1 |
| Decred | 1 | Degen | 1 |
| Dexit | 1 | DFK | 1 |
| Doma | 1 | edgeX L1 | 1 |
| Electroneum | 1 | Endurance | 1 |
| Energi | 1 | EnergyWeb | 1 |
| ENULS | 1 | EOS EVM | 1 |
| Ergo | 1 | Ethereal | 1 |
| Flux | 1 | Fuel | 1 |
| FunctionX | 1 | Fusion | 1 |
| GateLayer | 1 | Gensyn | 1 |
| GodwokenV1 | 1 | Goerli | 1 |
| GravityBridge | 1 | HeLa | 1 |
| Hibachi | 1 | Hoo | 1 |
| Horizen EON | 1 | IOTA | 1 |
| Irys | 1 | Juno | 1 |
| Kadena | 1 | Karura | 1 |
| KiteAI | 1 | Kroma | 1 |
| Kujira | 1 | Lens | 1 |
| Massa | 1 | Matchain | 1 |
| Meta | 1 | MetalL2 | 1 |
| Meter | 1 | Migaloo | 1 |
| Milkomeda A1 | 1 | Mixin | 1 |
| Neon | 1 | Oasys | 1 |
| Omax | 1 | OntologyEVM | 1 |
| Orai | 1 | Palm | 1 |
| Persistence | 1 | PGN | 1 |
| PlatON | 1 | Quai | 1 |
| Radix | 1 | Regen | 1 |
| Reya Network | 1 | Secret | 1 |
| Silicon zkEVM | 1 | Songbird | 1 |
| Stargaze | 1 | Stratis | 1 |
| Strato | 1 | Stride | 1 |
| Taraxa | 1 | Theta | 1 |
| Waves | 1 | Xai | 1 |
| Zkfair | 1 | zkLighter | 1 |
| zkVerify | 1 |  |  |

## TVL distribution

| Set | n | Min | p10 | Median | p90 | Max | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|
| All | 758 | $5,007,171 | $7,178,534 | $33,742,226 | $705,662,153 | $116,083,653,379 | $614,379,031 |
| Pre-token | 342 | $5,007,171 | $7,188,809 | $28,397,763 | $493,193,985 | $13,824,458,555 | $397,078,721 |
| Live-token | 416 | $5,016,411 | $7,215,663 | $37,816,879 | $914,679,314 | $116,083,653,379 | $793,024,959 |
| Watchlist | 40 | $51,272,081 | $62,533,149 | $152,788,602 | $567,984,665 | $2,753,981,495 | $323,323,131 |

## Seven-day TVL growth (percent)

| Set | n | Min | p10 | Median | p90 | Max | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|
| All (4 null) | 754 | -72.71 | -14.47 | -8.23 | 0.63 | 4,448.47 | -0.49 |
| Pre-token (2 null) | 340 | -72.71 | -14.25 | -6.82 | 4.47 | 4,448.47 | 8.67 |
| Live-token (2 null) | 414 | -40.10 | -14.84 | -8.80 | 0.00 | 44.60 | -8.01 |
| Watchlist (0 null) | 40 | -28.53 | -12.05 | -3.29 | 5.66 | 11.23 | -4.18 |

## Watchlist slugs

1. `armitage-by-wintermute`
2. `axis`
3. `b14g`
4. `bittensor-dtao`
5. `clearstar`
6. `curvance`
7. `doppler-finance`
8. `ember`
9. `firelight`
10. `galaxy-curation`
11. `gami-labs`
12. `gauntlet`
13. `hive-protocol`
14. `hyperithm`
15. `infinifi`
16. `k3-capital`
17. `keyrock`
18. `lagoon`
19. `lightning-network`
20. `lofty`
21. `mezo-earn`
22. `noble`
23. `nonce-capital`
24. `onre`
25. `opentrade`
26. `plume-vaults`
27. `r25`
28. `reti-pooling`
29. `rockawayx`
30. `saturn`
31. `steakhouse-financial`
32. `symbiotic`
33. `tori-finance`
34. `tulipa-capital`
35. `tydro`
36. `upshift`
37. `usdd`
38. `valos`
39. `veda`
40. `yuzu-money`

## Design inputs

- Fit only on live-token rows with positive mcap and TVL; keep live-token records separate from the pre-token board.
- Use natural-log mcap as the target and natural-log TVL as the scale term; use listing age relative to the snapshot date and winsorized/missing-aware 7d growth as additional terms.
- Estimate category effects from fit-eligible live-token rows and shrink sparse categories toward the global fit. The category table above exposes sample sizes and raw ratio dispersion.
- Treat the global median mcap/TVL above as the flat-multiple baseline. Evaluate both chronological train/test splits and leave-one-out predictions using median absolute log-error converted to an x-fold ratio with `exp(error)`.
- Growth has extreme positive outliers and nulls, so a robust transform and explicit missing-growth handling are required; do not use raw growth linearly.
- `listed_at` is protocol tracking age, not token age; missing dates require an explicit fallback.

