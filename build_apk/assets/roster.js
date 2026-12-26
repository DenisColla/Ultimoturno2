/* Snapshot offline del roster e delle durate PCM. I nomi delle banche audio sono stabili. */
window.UTRoster = {
  "currency": {
    "symbol": "Lek",
    "multiplier": 1000,
    "locale": "it-IT"
  },
  "protagonistTaunts": [
    {
      "id": 1,
      "source": "recording",
      "file": "audio-player/taunt_1.ogg"
    },
    {
      "id": 2,
      "source": "recording",
      "file": "audio-player/taunt_2.ogg"
    },
    {
      "id": 3,
      "source": "recording",
      "file": "audio-player/taunt_3.ogg"
    },
    {
      "id": 4,
      "source": "recording",
      "file": "audio-player/taunt_4.ogg"
    },
    {
      "id": 5,
      "source": "recording",
      "file": "audio-player/taunt_5.ogg"
    },
    {
      "id": 6,
      "source": "recording",
      "file": "audio-player/taunt_6.ogg"
    },
    {
      "id": 7,
      "source": "recording",
      "file": "audio-player/taunt_7.ogg"
    },
    {
      "id": 8,
      "source": "recording",
      "file": "audio-player/taunt_8.ogg"
    }
  ],
  "regularEnemyArchetypes": [
    {
      "id": "z1",
      "skinHex": "#d8a886",
      "hairStyle": "receding_dark",
      "hairHex": "#2a2623",
      "facialHair": "none",
      "outfit": "dark_suit_red_tie"
    },
    {
      "id": "z2",
      "skinHex": "#cfa07e",
      "hairStyle": "slick_side",
      "hairHex": "#3b3530",
      "facialHair": "stubble",
      "outfit": "open_collar_bloodstained_suit"
    },
    {
      "id": "z3",
      "skinHex": "#e0b394",
      "hairStyle": "short_parted",
      "hairHex": "#5a524c",
      "facialHair": "glasses_clean",
      "outfit": "offshore_charcoal_suit"
    },
    {
      "id": "z4",
      "skinHex": "#c99674",
      "hairStyle": "buzz_grey",
      "hairHex": "#7d7d82",
      "facialHair": "goatee",
      "outfit": "dark_trench_gloves"
    },
    {
      "id": "z5",
      "skinHex": "#dfb08c",
      "hairStyle": "combover_grey",
      "hairHex": "#9a9aa0",
      "facialHair": "none",
      "outfit": "blue_parliament_suit"
    },
    {
      "id": "z6",
      "skinHex": "#d29d7a",
      "hairStyle": "bald_crown",
      "hairHex": "#332e2b",
      "facialHair": "mustache_thick",
      "outfit": "pinstripe_vest_suit"
    },
    {
      "id": "z7",
      "skinHex": "#e4b99b",
      "hairStyle": "wavy_white",
      "hairHex": "#dadce0",
      "facialHair": "none",
      "outfit": "velvet_jacket_tie"
    },
    {
      "id": "z8",
      "skinHex": "#d4a281",
      "hairStyle": "short_grey_buzz",
      "hairHex": "#8a8d91",
      "facialHair": "short_white_stubble_beard",
      "outfit": "presidential_dark_suit"
    }
  ],
  "arcadeSpecials": [
    {
      "kind": "hound",
      "name": "L’Esattore Segugio",
      "hint": "balza da quattro metri, scansati e colpiscilo quando atterra",
      "slogans": []
    },
    {
      "kind": "armored",
      "name": "Il Portaborse Corazzato",
      "hint": "la valigetta para il primo fendente: usa parata, scatto o colpo caricato",
      "slogans": []
    },
    {
      "kind": "spin",
      "name": "Il Capocorrente",
      "hint": "aizza tutti finché ha il megafono, mira alla testa o al braccio",
      "slogans": [
        "Meno tasse, più tombe!",
        "Un morso a testa, lo giuro!",
        "Votatemi: sono già morto!",
        "Il ponte? Domani. Sempre domani!",
        "Trasparenza? Guardatemi le costole!",
        "Tangenti eque per tutti!",
        "Lavoro ai cugini, subito!",
        "Onestà! Onestà! E il resto mancia!"
      ]
    },
    {
      "kind": "sentinel",
      "name": "Il Burocrate Sentinella",
      "hint": "spacca la timbratrice collegata, oppure usa due colpi pesanti",
      "slogans": []
    },
    {
      "kind": "brute",
      "name": "La Guardia del Corpo",
      "hint": "carica dritta e sfonda i ripari leggeri, spostati di lato",
      "slogans": []
    }
  ],
  "levelBosses": [
    {
      "levelGlobalIndex": 1,
      "id": "corrupt_cash_boss",
      "displayName": "Il Collettore di Mazzette",
      "visualRecipe": {
        "baseArchetype": "z1",
        "skinHex": "#d8a886",
        "hairStyle": "receding_dark",
        "hairHex": "#252220",
        "facialHair": "double_chin_clean",
        "suitHex": "#1c2026",
        "tieHex": "#8f1111",
        "accessories": [
          "bulging_cash_pockets",
          "gold_watch"
        ]
      },
      "outfitPreset": "luxury_dark_suit_bulging_pockets",
      "weaponType": "thrown_lek_bundles",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Gjithçka ka një çmim!",
        "Merrni lekët!"
      ],
      "faceId": "corrupt_cash_boss"
    },
    {
      "levelGlobalIndex": 2,
      "id": "knife_assassin_boss",
      "displayName": "L'Accoltellatore",
      "visualRecipe": {
        "baseArchetype": "z2",
        "skinHex": "#cca080",
        "hairStyle": "slick_back_dark",
        "hairHex": "#1f1b18",
        "facialHair": "heavy_stubble_scar",
        "suitHex": "#2b1e1e",
        "shirtHex": "#d8d0c8",
        "accessories": [
          "blood_splatter_lapel"
        ]
      },
      "outfitPreset": "bloodstained_open_collar_suit",
      "weaponType": "combat_knife_melee_and_throw",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Nuk më shpëton dot!",
        "Një prerje e pastër!",
        "Radha jote tani!"
      ],
      "faceId": "knife_assassin_boss"
    },
    {
      "levelGlobalIndex": 3,
      "worldVoice": "audio-boss/world_1.ogg",
      "id": "trump",
      "displayName": "Il Magnate",
      "hudName": "Il Magnate",
      "visualRecipe": {
        "skinHex": "#e89b68",
        "hairStyle": "bronze_mask",
        "hairHex": "#ebd078",
        "facialHair": "none",
        "suitHex": "#122244",
        "shirtHex": "#ffffff",
        "tieHex": "#d61818",
        "accessories": [
          "extra_long_red_tie"
        ],
        "baseArchetype": "z3"
      },
      "outfitPreset": "navy_suit_long_red_tie_blonde_hair",
      "weaponType": "thrown_cash_and_gold_bricks",
      "voiceLang": "en-US",
      "catchphrases": [
        "You're fired!",
        "Fake news!",
        "Billions and billions!"
      ],
      "faceId": "z3"
    },
    {
      "levelGlobalIndex": 4,
      "id": "incinerator_boss",
      "displayName": "Il Barone degli Appalti",
      "visualRecipe": {
        "baseArchetype": "z3",
        "skinHex": "#dfb192",
        "hairStyle": "neat_side_part",
        "hairHex": "#3b3531",
        "facialHair": "rimless_glasses",
        "suitHex": "#262b33",
        "tieHex": "#1f5f8b",
        "accessories": [
          "metal_briefcase"
        ]
      },
      "outfitPreset": "offshore_suit_briefcase",
      "weaponType": "explosive_money_briefcase",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Miliarda në erë!",
        "Asnjë provë nuk mbetet!"
      ],
      "faceId": "incinerator_boss"
    },
    {
      "levelGlobalIndex": 5,
      "id": "desert_insurgent_boss",
      "displayName": "Il Contrabbandiere",
      "visualRecipe": {
        "skinHex": "#c79a76",
        "hairStyle": "desert_sentinel",
        "hairHex": "#f2efe9",
        "facialHair": "white_beard",
        "jacketHex": "#555d36",
        "tunicHex": "#e6dfd3",
        "accessories": [
          "wool_cap_3d",
          "diving_goggles_3d",
          "olive_field_jacket"
        ],
        "baseArchetype": "z6"
      },
      "outfitPreset": "wool_cap_olive_jacket_cream_tunic",
      "weaponType": "timed_explosive_packs_and_burst",
      "voiceLang": "it-IT",
      "catchphrases": [
        "La trappola è pronta!",
        "Nessuna via di fuga!"
      ],
      "faceId": "z6"
    },
    {
      "levelGlobalIndex": 6,
      "worldVoice": "audio-boss/world_2.ogg",
      "id": "candelabrum_boss",
      "displayName": "Il Cerimoniere",
      "hudName": "Il Cerimoniere",
      "visualRecipe": {
        "skinHex": "#dfb092",
        "hairStyle": "ember_mask",
        "hairHex": "#cfd4db",
        "facialHair": "none",
        "suitHex": "#141929",
        "shirtHex": "#ffffff",
        "tieHex": "#1d4f91",
        "accessories": [
          "bronze_circlet_3d",
          "round_medallion_necklace_3d",
          "ceremonial_brazier_3d"
        ],
        "baseArchetype": "z7"
      },
      "outfitPreset": "dark_suit_round_medallion",
      "weaponType": "ceremonial_brazier_fire",
      "voiceLang": "en-US",
      "catchphrases": [
        "Total victory!",
        "We will never stop!"
      ],
      "phase2": {
        "triggerHpRatio": 0.5,
        "displayName": "BAAL — Signore del Fuoco",
        "formPreset": "baal_horned_bronze_obsidian_deity",
        "weaponType": "baal_fire_pillars_and_infernal_ring",
        "catchphrases": [
          "Io sono Baal! Inchinatevi alle fiamme!",
          "Cenere alla cenere!"
        ]
      },
      "faceId": "z7"
    },
    {
      "levelGlobalIndex": 7,
      "id": "bunker_commander_boss",
      "displayName": "Il Comandante",
      "visualRecipe": {
        "skinHex": "#e0b89c",
        "hairStyle": "iron_visor",
        "hairHex": "#1c1917",
        "facialHair": "none",
        "suitHex": "#8c734b",
        "pantsHex": "#2a2622",
        "accessories": [
          "steel_band_generic",
          "high_black_riding_boots"
        ],
        "baseArchetype": "z4"
      },
      "outfitPreset": "tan_uniform_steel_band_dark_breeches_high_boots",
      "weaponType": "rapid_pistol_and_gas_canisters",
      "voiceLang": "de-DE",
      "catchphrases": [
        "Nein! Nein! Nein!",
        "Das war ein Befehl!"
      ],
      "faceId": "z4"
    },
    {
      "levelGlobalIndex": 8,
      "id": "blade_syndicate_boss",
      "displayName": "Il Chirurgo Nero",
      "visualRecipe": {
        "baseArchetype": "z4",
        "skinHex": "#c99674",
        "hairStyle": "buzz_grey",
        "hairHex": "#75757a",
        "facialHair": "sharp_goatee",
        "suitHex": "#141417",
        "accessories": [
          "black_leather_gloves",
          "dual_steel_blades"
        ]
      },
      "outfitPreset": "dark_coat_gloves",
      "weaponType": "dual_knives_dash_and_fan_throw",
      "voiceLang": "it-IT",
      "catchphrases": [
        "Operazione terminata!",
        "Taglio netto al bilancio!"
      ],
      "faceId": "blade_syndicate_boss"
    },
    {
      "levelGlobalIndex": 9,
      "worldVoice": "audio-boss/world_3.ogg",
      "id": "final_boss_z8",
      "displayName": "L’Architetto",
      "hudName": "L’Architetto",
      "visualRecipe": {
        "baseArchetype": "z8",
        "skinHex": "#d4a281",
        "hairStyle": "very_short_grey_buzz",
        "hairHex": "#8a8d91",
        "facialHair": "trimmed_white_grey_beard_mustache",
        "suitHex": "#16181d",
        "shirtHex": "#1e2026",
        "footwear": "white_sneakers",
        "accessories": [
          "white_sneakers_3d"
        ]
      },
      "outfitPreset": "dark_suit_white_sneakers",
      "footwear": "white_sneakers",
      "weaponType": "heavy_lek_and_gold_barrage",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Me qetësi dhe dashuri!",
        "Shtatë përqind!",
        "Unë jam ligji këtu!"
      ],
      "faceId": "final_boss_z8"
    },
    {
      "levelGlobalIndex": 10,
      "id": "parliament_clerk",
      "displayName": "Il Cancelliere",
      "visualRecipe": {
        "baseArchetype": "z1",
        "skinHex": "#d8a886",
        "hairStyle": "receding_dark",
        "hairHex": "#252220",
        "facialHair": "double_chin_clean",
        "suitHex": "#1c2026",
        "tieHex": "#8f1111",
        "accessories": [
          "bulging_cash_pockets",
          "gold_watch"
        ]
      },
      "outfitPreset": "luxury_dark_suit_bulging_pockets",
      "weaponType": "thrown_lek_bundles",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Gjithçka ka një çmim!",
        "Merrni lekët!"
      ],
      "faceId": "corrupt_cash_boss",
      "outfitId": "corrupt_cash_boss",
      "voiceId": "corrupt_cash_boss"
    },
    {
      "levelGlobalIndex": 11,
      "id": "parliament_warden",
      "displayName": "La Guardia dei Sigilli",
      "visualRecipe": {
        "baseArchetype": "z3",
        "skinHex": "#dfb192",
        "hairStyle": "neat_side_part",
        "hairHex": "#3b3531",
        "facialHair": "rimless_glasses",
        "suitHex": "#262b33",
        "tieHex": "#1f5f8b",
        "accessories": [
          "metal_briefcase"
        ]
      },
      "outfitPreset": "offshore_suit_briefcase",
      "weaponType": "explosive_money_briefcase",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Miliarda në erë!",
        "Asnjë provë nuk mbetet!"
      ],
      "faceId": "incinerator_boss",
      "outfitId": "incinerator_boss",
      "voiceId": "incinerator_boss"
    },
    {
      "levelGlobalIndex": 12,
      "id": "parliament_marshal",
      "displayName": "Il Maresciallo",
      "visualRecipe": {
        "skinHex": "#e0b89c",
        "hairStyle": "iron_visor",
        "hairHex": "#1c1917",
        "facialHair": "none",
        "suitHex": "#8c734b",
        "pantsHex": "#2a2622",
        "accessories": [
          "steel_band_generic",
          "high_black_riding_boots"
        ],
        "baseArchetype": "z4"
      },
      "outfitPreset": "tan_uniform_steel_band_dark_breeches_high_boots",
      "weaponType": "rapid_pistol_and_gas_canisters",
      "voiceLang": "de-DE",
      "catchphrases": [
        "Nein! Nein! Nein!",
        "Das war ein Befehl!"
      ],
      "faceId": "z4",
      "outfitId": "bunker_commander_boss",
      "voiceId": "bunker_commander_boss"
    },
    {
      "levelGlobalIndex": 13,
      "id": "parliament_idramo",
      "displayName": "Idramo",
      "visualRecipe": {
        "baseArchetype": "z4",
        "skinHex": "#c99674",
        "hairStyle": "buzz_grey",
        "hairHex": "#75757a",
        "facialHair": "sharp_goatee",
        "suitHex": "#141417",
        "accessories": [
          "black_leather_gloves",
          "dual_steel_blades"
        ]
      },
      "outfitPreset": "dark_coat_gloves",
      "weaponType": "parliament_gold",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Gjithçka ka një çmim!",
        "Merrni lekët!"
      ],
      "faceId": "blade_syndicate_boss",
      "outfitId": "blade_syndicate_boss",
      "voiceId": "corrupt_cash_boss"
    }
  ],
  "finalRival": {
    "levelGlobalIndex": 13,
    "id": "parliament_saliveriscia",
    "displayName": "Saliveriscia",
    "visualRecipe": {
      "baseArchetype": "z2",
      "skinHex": "#cca080",
      "hairStyle": "slick_back_dark",
      "hairHex": "#1f1b18",
      "facialHair": "heavy_stubble_scar",
      "suitHex": "#2b1e1e",
      "shirtHex": "#d8d0c8",
      "accessories": [
        "blood_splatter_lapel"
      ]
    },
    "outfitPreset": "bloodstained_open_collar_suit",
    "weaponType": "parliament_shadow",
    "voiceLang": "sq-AL",
    "catchphrases": [
      "Nuk më shpëton dot!",
      "Një prerje e pastër!",
      "Radha jote tani!"
    ],
    "faceId": "knife_assassin_boss",
    "outfitId": "knife_assassin_boss",
    "voiceId": "knife_assassin_boss"
  },
  "speechSeconds": {
    "audio-player/taunt_1.ogg": 1.793016,
    "audio-player/taunt_2.ogg": 1.619002,
    "audio-player/taunt_3.ogg": 1.88,
    "audio-player/taunt_4.ogg": 1.506009,
    "audio-player/taunt_5.ogg": 2.55102,
    "audio-player/taunt_6.ogg": 1.894014,
    "audio-player/taunt_7.ogg": 1.954014,
    "audio-player/taunt_8.ogg": 4.467007,
    "audio-boss/corrupt_cash_boss_1.ogg": 1.586712,
    "audio-boss/corrupt_cash_boss_2.ogg": 1.177619,
    "audio-boss/knife_assassin_boss_1.ogg": 1.180907,
    "audio-boss/knife_assassin_boss_2.ogg": 1.221293,
    "audio-boss/knife_assassin_boss_3.ogg": 1.039705,
    "audio-boss/trump_1.ogg": 0.91229,
    "audio-boss/trump_2.ogg": 0.928458,
    "audio-boss/trump_3.ogg": 1.299796,
    "audio-boss/incinerator_boss_1.ogg": 1.146757,
    "audio-boss/incinerator_boss_2.ogg": 1.649365,
    "audio-boss/desert_insurgent_boss_1.ogg": 1.645442,
    "audio-boss/desert_insurgent_boss_2.ogg": 1.590839,
    "audio-boss/candelabrum_boss_1.ogg": 1.187596,
    "audio-boss/candelabrum_boss_2.ogg": 1.341315,
    "audio-boss/baal_1.ogg": 3.781338,
    "audio-boss/baal_2.ogg": 1.693084,
    "audio-boss/bunker_commander_boss_1.ogg": 1.763515,
    "audio-boss/bunker_commander_boss_2.ogg": 1.277959,
    "audio-boss/blade_syndicate_boss_1.ogg": 1.614807,
    "audio-boss/blade_syndicate_boss_2.ogg": 1.46619,
    "audio-boss/final_boss_z8_1.ogg": 1.866259,
    "audio-boss/final_boss_z8_2.ogg": 1.62737,
    "audio-boss/final_boss_z8_3.ogg": 1.721905,
    "audio-zombie/zombie_1.ogg": 5.489025,
    "audio-zombie/zombie_2.ogg": 6.48483,
    "audio-zombie/zombie_3.ogg": 4.503107,
    "audio-zombie/zombie_4.ogg": 6.17356,
    "audio-zombie/zombie_5.ogg": 6.761723,
    "audio-boss/world_1.ogg": 7.147551,
    "audio-boss/world_2.ogg": 6.904104,
    "audio-boss/world_3.ogg": 9.392925
  }
};
