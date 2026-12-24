# Immaculate Conception · Norwood Park

The game uses a local map with north up, east to the right and 1.73 game units per meter. The approximate bounds are 41.98248° to 41.99755° N and 87.81710° to 87.78710° W. The playing area runs from Devon to Bryn Mawr. No map tile requests or location permissions are needed to play.

## Data

* Roads, parks and railways © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The extracted and simplified paths in the `streets`, `parks` and `rail` arrays of [ic-geo.js](ic-geo.js) and the campus outlines in [norwood.js](norwood.js) are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Streets include width for the game's traffic model.
* The independent `sites` array comes from [City of Chicago Building Footprints](https://data.cityofchicago.org/d/syp8-uezg). Each record stores center X, center Y, the long axis heading in radians and approximate footprint area in square meters. Small outbuildings and very large complexes are excluded. The game uses 3,338 candidate sites and skips footprints that conflict with playable roads, other models, or reserved campus space.
* The layout was checked visually against [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) and photos from the [IC parish](https://www.icchicago.org/). No aerial photography is distributed in the game.
* Norwood Park School’s angled wings and entrance follow the city footprint. The court, drive, walks, open lawn and parking use aerial references. Additional references include [Roden Library](https://www.chipublib.org/locations/60/), [Onahan School](https://www.onahanschool.org/) and the [Chicago Park District](https://www.chicagoparkdistrict.com/parks-facilities/norwood-park). Building details, signage and the space between buildings are stylized. The game shifts some landmarks to fit the widened streets.

## Art and scale

The models in [ic-campus.js](ic-campus.js) interpret the school wings, church, gym and annex. The neighborhood module [norwood.js](norwood.js) adds the train, station, parks, businesses and other local landmarks. The Circle and school grounds are adjusted by hand to leave room for larger homes, wider streets and open playing fields. The campus view is rendered from the game. Houses use a selection of neighborhood models placed using city data. Roofs, facades, road widths, parking stripes, play equipment and building heights are artistic approximations for gameplay.

The school marks come from [Immaculate Conception](https://www.icchicago.org/custom/images/logo.png), [St. Juliana](https://www.stjuliana.org/pics/sjs_logo_color.png), [Queen of All Saints](https://www.qas-school.org/) and [St. Mary of the Woods](https://www.smowschool.org/pics/header_logo.png). They belong to their respective owners. This independent game is not affiliated with the schools.

The four playable characters are original game models. The SMOW Knight draws on the “Little Knights” mark listed in the [school handbook](https://www.smowschool.org/pdf/2026-2027_Family_Handbook-2.pdf). The lineup image shows the four holes posed together on the in-game field.

## Map size and phone view

| Map | Boundary in game units | Land in square game units |
| --- | ---: | ---: |
| Gobble Town | 3,280 × 3,280 | 10.76 million |
| Chicago | 3,280 × 3,280 | 7.59 million |
| New York | 3,280 × 3,280 | 7.97 million |
| IC / Norwood Park | 4,320 × 2,908 | 12.56 million |

The three older maps use the version 32 boundaries. Land estimates for Chicago and New York count the game's 8 × 8 land cells, including parks and excluding water. IC spans the full width from north coordinate 706 to south coordinate 3,614. Only that rectangle is playable. Its area is about 17% larger than the original Gobble Town.

At 3,000 points, version 37 reached level 39. Version 38 reaches level 30, keeping the camera closer. The level thresholds through 21 stay the same. IC and Norwood Park School still fit at 420 and 840 points respectively. The cost per level gradually returns to the original rate by level 26.

Run `python tests/phone_view.py` from the project root with Python Playwright and Chromium installed to check the thresholds and full building meshes in the flyover and in high-level play.

These test frames use a 390 × 844 phone viewport, the lowest automatic quality setting, and a simulated score of 3,000 at the same location. The camera follows the same player coordinates near Norwood Crossing. Its distance drops from 3,123 to 2,055 game units.

| Version 37 | Version 38 |
| --- | --- |
| ![Previous view at 3,000 points](img/phone-v37.webp) | ![Revised view at 3,000 points](img/phone-v38.webp) |
