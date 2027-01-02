![logo](assets/logo.png)

An autochess game themed after Pokemon.

Play at https://autochess.caterpie.ninja

I don't own the concept of Pokemon, the sprites, or anything else related to Pokemon. Those belong to GameFreak, The Pokemon Company and Nintendo. I'm well aware such disclaimers don't really mean anything, but oh well.

## Resource credits
All Pokemon resources acquired from the [Pokemon Essentials Resource Pack](https://www.pokecommunity.com/threads/generation-9-resource-pack-v21-1.527398/)

Specifically:

Pokemon Icon Sprites:
-Gen 1-6 Pokemon Icon Sprites - Alaguesia, harveydentmd
-Gen 7 Pokemon Icon Sprites - Marin, MapleBranchWing, Contributors to the DS Styled Gen 7+ Repository
-Gen 8 Icon Sprites - Larry Turbo, Leparagon
-Shiny Icon Sprites - StarrWolf, Pokemon Shattered Light Team
-PLA Pokemon Icon Sprites - LuigiTKO
-Gen 9 Icon Sprites - ezerart, JordanosArt
-PLA Vanilla Icon Sprites - LuigiTKO, Pikafan2000, Cesare_CBass, Vent, Cesare_Cbass, MultiDiegoDani, leParagon, JWNutz
and thanks for Pokémon Icons Act 2.9 - Teracristalizando
-Gen 9 Vanilla Icon Sprites - Vent, Katten, leParagon, Cesare_CBass, AlexandreV2.0, Carmanekko, GRAFAIAIMX
also thanks to Axel Loquendo, CarmaNekko, Divaruta 666, Okyo, JLauz735, and ClaraDragon for Iconos 9na Gen gba completos

Pokemon Gen 9 Overworld sprites:
-Gen 1-5 Pokemon Overworlds - MissingLukey, help-14, Kymoyonian, cSc-A7X, 2and2makes5, Pokegirl4ever, Fernandojl, Silver-Skies, TyranitarDark, Getsuei-H, Kid1513, Milomilotic11, Kyt666, kdiamo11, Chocosrawlooid, Syledude, Gallanty, Gizamimi-Pichu, 2and2makes5, Zyon17,LarryTurbo, spritesstealer, LarryTurbo
-Gen 6+ Berry Tree Overworlds - Anarlaurendil
-Gen 6 Pokemon Overworlds - princess-pheonix, LunarDusk, Wolfang62, TintjeMadelintje101, piphybuilder88
-Gen 7 Pokemon Overworlds - Larry Turbo, princess-pheonix
-Gen 8 Pokemon Overworlds - SageDeoxys, Wolfang62, LarryTurbo, tammyclaydon
-PLA Pokemon Overworlds - Boonzeet, DarkusShadow, princess-phoenix, Ezeart, WolfPP
-Gen 9 Pokemon Overworlds - Azria, DarkusShadow, EduarPokeN, Carmanekko, StarWolff, Caruban

Gen 5 font "Truth and Ideals" - bonzairob @ 3dPE
Gen 5 PC box wallpapers - ripped by Barubary
Gen 3 narrow font - from the pret/pokeemerald decompilation (https://github.com/pret/pokeemerald), with a few glyphs redrawn
Item icons - from [PokeAPI/sprites](https://github.com/PokeAPI/sprites)
Substitute doll sprites - overworld from [rh-hideout/pokeemerald-expansion](https://github.com/rh-hideout/pokeemerald-expansion) (by way of merrp's followers branch), front from [PokeAPI/sprites](https://github.com/PokeAPI/sprites)
PC hand sprite - from the pret/pokeemerald decompilation (https://github.com/pret/pokeemerald)

## Running the game

Clone the repo

Install Node -> https://nodejs.org/en/
Install Yarn -> https://yarnpkg.com/en/docs/install

`yarn` to install dependencies
`yarn start` to start the local dev server
Visit `localhost:8080` to access the game

## Tests

Tests live in `spec.ts` files alongside the code they test. Use `yarn test` to run the tests.

There are technically two kinds of tests:
- Pure unit tests just test pure functions. These can run in node.
- Phaser functional tests test game logic running real Phaser code (mostly needed because of how badly I coupled game logic and Phaser objects lol). These currently run in jsdom mode with a few things mocked/stubbed to make it work.

These two tests are not currently separated into different files, but probably should be for performance purposes. Ideally the Phaser functional tests should run in a browser and not just jsdom, to minimise the mocks and stubs.

## Contributing
There's a trello board here with all the stuff I'm planning: https://trello.com/b/ncSePCMD/pokemon-autochess
Feel free to create an issue, then a PR if you want to add some code. There's a `standalone` tag for good tasks that aren't dependent on anything else.

## Game Design Resources
https://drive.google.com/open?id=136L8KTz_NVKMUWZYl-B14twMeDyIot6p
