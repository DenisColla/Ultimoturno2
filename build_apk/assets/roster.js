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
  ],  "heroLines": {
    "salo": [
      {
        "id": 1,
        "file": "audio-hero/salo_1.ogg",
        "text": "Unë i firmosa këto kontrata!",
        "caption": "Questi contratti li ho firmati io!"
      },
      {
        "id": 2,
        "file": "audio-hero/salo_2.ogg",
        "text": "E njoh çmimin tënd!",
        "caption": "Conosco il tuo prezzo!"
      },
      {
        "id": 3,
        "file": "audio-hero/salo_3.ogg",
        "text": "Kompania më detyrohet!",
        "caption": "La Compagnia è in debito con me!"
      },
      {
        "id": 4,
        "file": "audio-hero/salo_4.ogg",
        "text": "Faturë e mbyllur!",
        "caption": "Fattura chiusa!"
      },
      {
        "id": 5,
        "file": "audio-hero/salo_5.ogg",
        "text": "Merre zarfin!",
        "caption": "Prenditi la busta!"
      }
    ],
    "aaron": [
      {
        "id": 1,
        "file": "audio-hero/aaron_1.ogg",
        "text": "Ku është vëllai im?",
        "caption": "Dov’è mio fratello?"
      },
      {
        "id": 2,
        "file": "audio-hero/aaron_2.ogg",
        "text": "Kam prova për të gjithë!",
        "caption": "Ho le prove su tutti!"
      },
      {
        "id": 3,
        "file": "audio-hero/aaron_3.ogg",
        "text": "Një emër më pak!",
        "caption": "Un nome in meno!"
      },
      {
        "id": 4,
        "file": "audio-hero/aaron_4.ogg",
        "text": "Po afrohem, vëlla!",
        "caption": "Sto arrivando, fratello!"
      },
      {
        "id": 5,
        "file": "audio-hero/aaron_5.ogg",
        "text": "Tani flasin faktet!",
        "caption": "Adesso parlano i fatti!"
      }
    ]
  },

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
      "faceId": "corrupt_cash_boss",
      "captions": [
        "Ogni cosa ha un prezzo!",
        "Prendete i lek!"
      ],
      "actBanners": [
        "Il Collettore chiama i suoi esattori",
        "Cassa vuota: il Collettore butta tutto"
      ]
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
      "faceId": "knife_assassin_boss",
      "captions": [
        "Non mi scappi!",
        "Un taglio pulito!",
        "Adesso tocca a te!"
      ],
      "actBanners": [
        "L’Accoltellatore fischia: arriva la scorta",
        "Niente testimoni: l’Accoltellatore carica"
      ]
    },
    {
      "levelGlobalIndex": 3,
      "worldVoice": "audio-boss/world_1.ogg",
      "id": "trump",
      "displayName": "Il Magnate",
      "hudName": "Il Magnate",
      "visualRecipe": {
        "skinHex": "#d9a27a",
        "hairStyle": "tycoon_slick",
        "hairHex": "#1d1a1c",
        "facialHair": "gold_grin_pencil_moustache",
        "suitHex": "#3a1d3f",
        "shirtHex": "#f3ead6",
        "tieHex": "#c9952e",
        "accessories": [
          "top_hat",
          "fur_collar",
          "stolen_seals"
        ]
      },
      "outfitPreset": "oligarch_fur_coat_stolen_seals",
      "weaponType": "thrown_cash_and_gold_bricks",
      "voiceLang": "en-US",
      "catchphrases": [
        "You're fired!",
        "Fake news!",
        "Billions and billions!"
      ],
      "faceId": "magnate",
      "captions": [
        "Sei licenziato!",
        "Notizie false!",
        "Miliardi e miliardi!"
      ],
      "actBanners": [
        "Il Magnate sub-appalta i Sigilli ai soci",
        "Titoli in caduta: Il Magnate paga in lingotti"
      ],
      "outfitId": "magnate"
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
      "faceId": "incinerator_boss",
      "captions": [
        "Miliardi al vento!",
        "Non resta nessuna prova!"
      ],
      "actBanners": [
        "Secondo lotto: valigette doppie, stessi vincitori",
        "Ispezione in arrivo: il Barone brucia le fatture"
      ]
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
      "faceId": "z6",
      "actBanners": [
        "Trappole accoppiate e rinforzi dalla stiva",
        "Ultime cariche: nessuna via di fuga"
      ]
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
      "faceId": "z7",
      "captions": [
        "Vittoria totale!",
        "Non ci fermeremo mai!"
      ],
      "actBanners": [
        "",
        "Le fiamme chiedono tutto il ponte"
      ]
    },
    {
      "levelGlobalIndex": 7,
      "id": "bunker_commander_boss",
      "displayName": "Il Comandante",
      "visualRecipe": {
        "skinHex": "#d6a27e",
        "hairStyle": "contractor_beret",
        "hairHex": "#2b2622",
        "facialHair": "mirror_aviators_cigar",
        "suitHex": "#5d6147",
        "pantsHex": "#2f3128",
        "shirtHex": "#23261f",
        "accessories": [
          "contract_patches",
          "high_black_riding_boots"
        ]
      },
      "outfitPreset": "private_army_contractor",
      "weaponType": "rapid_pistol_and_gas_canisters",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Siguria ka tarifë!",
        "Kontrata është me mua!",
        "Faturoni çdo plumb!",
        "Dyfish, me urgjencë!",
        "Pa mua, digjeni vulat!",
        "Avokatin tim, tani!"
      ],
      "captions": [
        "La sicurezza ha una tariffa!",
        "Il contratto è con me!",
        "Fatturate ogni proiettile!",
        "Il doppio, con urgenza!",
        "Senza di me, bruciate i Sigilli!",
        "Il mio avvocato, subito!"
      ],
      "actLines": [
        [
          1,
          2
        ],
        [
          3,
          4
        ],
        [
          5,
          6
        ]
      ],
      "actBanners": [
        "Clausola di urgenza: il Comandante fattura altri uomini",
        "Contratto stracciato: il Comandante spara sul conto"
      ],
      "faceId": "bunker_commander_boss",
      "outfitId": "bunker_commander_boss"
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
      "faceId": "blade_syndicate_boss",
      "actBanners": [
        "Tagli lineari: il Chirurgo chiama i sindacalisti gialli",
        "Sala operatoria chiusa: il Chirurgo opera da solo"
      ]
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
      "faceId": "final_boss_z8",
      "captions": [
        "Con calma e con amore!",
        "Sette per cento!",
        "Qui la legge sono io!"
      ],
      "actBanners": [
        "Variante al progetto: il sette diventa quattordici per cento",
        "Il cantiere crolla: l’Architetto scarica i costi"
      ]
    },
    {
      "levelGlobalIndex": 10,
      "id": "parliament_clerk",
      "displayName": "Il Cancelliere",
      "visualRecipe": {
        "baseArchetype": "z1",
        "skinHex": "#d9cdb0",
        "hairStyle": "powdered_judge_wig",
        "hairHex": "#e9e4d6",
        "facialHair": "gold_monocle_ink",
        "suitHex": "#17171d",
        "shirtHex": "#f6f1e2",
        "tieHex": "#f6f1e2",
        "accessories": [
          "rubber_stamps",
          "lace_jabot"
        ]
      },
      "outfitPreset": "black_robe_lace_stamps",
      "weaponType": "thrown_lek_bundles",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Pa vulë, nuk ekziston!",
        "Numri juaj është nëntëqind!",
        "Mungon një dokument!",
        "Kthehuni nesër!",
        "Arkivi po digjet!",
        "Nuk kam firmosur asgjë!"
      ],
      "captions": [
        "Senza timbro non esisti!",
        "Il suo numero è il novecento!",
        "Manca un documento!",
        "Ripassi domani!",
        "L’archivio va a fuoco!",
        "Io non ho firmato niente!"
      ],
      "actLines": [
        [
          1,
          2
        ],
        [
          3,
          4
        ],
        [
          5,
          6
        ]
      ],
      "actBanners": [
        "Il Cancelliere apre tutti gli sportelli insieme",
        "Archivio in fiamme: decreti a raffica"
      ],
      "faceId": "parliament_clerk",
      "outfitId": "parliament_clerk",
      "voiceId": "parliament_clerk"
    },
    {
      "levelGlobalIndex": 11,
      "id": "parliament_warden",
      "displayName": "La Guardia dei Sigilli",
      "visualRecipe": {
        "baseArchetype": "z3",
        "skinHex": "#cf8f6c",
        "hairStyle": "waxed_shaven",
        "hairHex": "#7a3a1c",
        "facialHair": "handlebar_wax_seal",
        "suitHex": "#14385e",
        "shirtHex": "#f1e8cf",
        "pantsHex": "#1a2230",
        "accessories": [
          "key_ring",
          "gold_frogging"
        ]
      },
      "outfitPreset": "ceremonial_blue_gold_keys",
      "weaponType": "explosive_money_briefcase",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Vulat janë të miat!",
        "Çelësi kushton shtrenjtë!",
        "Tenderi është i mbyllur!",
        "Fitoi kushëriri im!",
        "Kush e hapi derën?",
        "Unë vetëm ruaja!"
      ],
      "captions": [
        "I Sigilli sono miei!",
        "La chiave costa cara!",
        "La gara è chiusa!",
        "Ha vinto mio cugino!",
        "Chi ha aperto la porta?",
        "Io facevo solo la guardia!"
      ],
      "actLines": [
        [
          1,
          2
        ],
        [
          3,
          4
        ],
        [
          5,
          6
        ]
      ],
      "actBanners": [
        "La Guardia convoca i cugini vincitori della gara",
        "Cassaforte aperta: la Guardia difende l’ultima chiave"
      ],
      "faceId": "parliament_warden",
      "outfitId": "parliament_warden",
      "voiceId": "parliament_warden"
    },
    {
      "levelGlobalIndex": 12,
      "id": "parliament_marshal",
      "displayName": "Il Maresciallo",
      "visualRecipe": {
        "baseArchetype": "z4",
        "skinHex": "#e2a083",
        "hairStyle": "short_grey_buzz",
        "hairHex": "#e8e6df",
        "facialHair": "walrus_sideburns",
        "suitHex": "#e6e1d2",
        "shirtHex": "#e6e1d2",
        "pantsHex": "#20283c",
        "accessories": [
          "bought_medals",
          "red_sash",
          "peaked_cap"
        ]
      },
      "outfitPreset": "white_dress_uniform_medals_sash",
      "weaponType": "rapid_pistol_and_gas_canisters",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Medaljet i bleva vetë!",
        "Përpara, ju të parët!",
        "Buxheti jam unë!",
        "Kush pyet, shkon në front!",
        "Tërheqje strategjike!",
        "Pensionin tim, jo!"
      ],
      "captions": [
        "Le medaglie me le sono comprate!",
        "Avanti, prima voi!",
        "Il bilancio della difesa sono io!",
        "Chi fa domande va al fronte!",
        "Ritirata strategica!",
        "La mia pensione no!"
      ],
      "actLines": [
        [
          1,
          2
        ],
        [
          3,
          4
        ],
        [
          5,
          6
        ]
      ],
      "actBanners": [
        "Il Maresciallo manda avanti gli altri",
        "Ritirata strategica: il Maresciallo spara a tutto"
      ],
      "faceId": "parliament_marshal",
      "outfitId": "parliament_marshal",
      "voiceId": "parliament_marshal"
    },
    {
      "levelGlobalIndex": 13,
      "id": "parliament_idramo",
      "displayName": "Idramo",
      "visualRecipe": {
        "baseArchetype": "z4",
        "skinHex": "#c89468",
        "hairStyle": "waxed_shaven",
        "hairHex": "#ece7dc",
        "facialHair": "gold_dipped_beard",
        "suitHex": "#8f6a1c",
        "shirtHex": "#141016",
        "pantsHex": "#1b171d",
        "accessories": [
          "paint_splashes",
          "gold_chain"
        ]
      },
      "outfitPreset": "gold_leaf_suit_paint",
      "weaponType": "parliament_gold",
      "voiceLang": "sq-AL",
      "catchphrases": [
        "Shteti jam unë!",
        "Çdo kullë ka pjesën time!",
        "Votoni, ose paguani!",
        "Më shumë ar, më pak ligje!",
        "Pa mua, vetëm errësirë!",
        "Populli më detyrohet!"
      ],
      "captions": [
        "Lo Stato sono io!",
        "Ogni torre ha la mia quota!",
        "Votate, oppure pagate!",
        "Più oro, meno leggi!",
        "Senza di me solo buio!",
        "Il popolo è in debito con me!"
      ],
      "actLines": [
        [
          1,
          2
        ],
        [
          3,
          4
        ],
        [
          5,
          6
        ]
      ],
      "actBanners": [
        "Idramo pone la fiducia",
        "L’Emiciclo è mio! Idramo delira dal banco"
      ],
      "faceId": "parliament_idramo",
      "outfitId": "parliament_idramo",
      "voiceId": "parliament_idramo"
    }
  ],
  "finalRival": {
    "levelGlobalIndex": 13,
    "id": "parliament_saliveriscia",
    "displayName": "Saliveriscia",
    "visualRecipe": {
      "baseArchetype": "z2",
      "skinHex": "#d3b29c",
      "hairStyle": "silver_bouffant",
      "hairHex": "#d8dee6",
      "facialHair": "bruised_eyes",
      "suitHex": "#1c2f63",
      "shirtHex": "#eef3f8",
      "tieHex": "#54b7d3",
      "accessories": [
        "decree_scrolls",
        "microphone_lapel"
      ]
    },
    "outfitPreset": "midnight_blue_decrees",
    "weaponType": "parliament_shadow",
    "voiceLang": "sq-AL",
    "catchphrases": [
      "Dekret! Dekret! Dekret!",
      "Fajin e ka tjetri!",
      "Kam fakte, nesër!",
      "Imuniteti nuk preket!",
      "Do të kthehem gjithmonë!",
      "Më rrëzoi ai, jo ju!"
    ],
    "captions": [
      "Decreto! Decreto! Decreto!",
      "La colpa è dell’altro!",
      "Ho le prove, domani!",
      "L’immunità non si tocca!",
      "Io tornerò sempre!",
      "Mi ha tradito lui, non voi!"
    ],
    "actLines": [
      [
        1,
        2
      ],
      [
        3,
        4
      ],
      [
        5,
        6
      ]
    ],
    "actBanners": [
      "Saliveriscia pone la fiducia",
      "Complotto! Saliveriscia delira dal banco"
    ],
    "faceId": "parliament_saliveriscia",
    "outfitId": "parliament_saliveriscia",
    "voiceId": "parliament_saliveriscia"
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
    "audio-boss/corrupt_cash_boss_1.ogg": 1.250021,
    "audio-boss/corrupt_cash_boss_2.ogg": 0.85175,
    "audio-boss/knife_assassin_boss_1.ogg": 1.155312,
    "audio-boss/knife_assassin_boss_2.ogg": 1.213896,
    "audio-boss/knife_assassin_boss_3.ogg": 1.222958,
    "audio-boss/trump_1.ogg": 0.858187,
    "audio-boss/trump_2.ogg": 0.934458,
    "audio-boss/trump_3.ogg": 1.283917,
    "audio-boss/incinerator_boss_1.ogg": 0.927646,
    "audio-boss/incinerator_boss_2.ogg": 1.177938,
    "audio-boss/desert_insurgent_boss_1.ogg": 1.589458,
    "audio-boss/desert_insurgent_boss_2.ogg": 1.532146,
    "audio-boss/candelabrum_boss_1.ogg": 1.100604,
    "audio-boss/candelabrum_boss_2.ogg": 1.254875,
    "audio-boss/baal_1.ogg": 3.709625,
    "audio-boss/baal_2.ogg": 1.617875,
    "audio-boss/bunker_commander_boss_1.ogg": 1.290667,
    "audio-boss/bunker_commander_boss_2.ogg": 1.123125,
    "audio-boss/blade_syndicate_boss_1.ogg": 1.518958,
    "audio-boss/blade_syndicate_boss_2.ogg": 1.362146,
    "audio-boss/final_boss_z8_1.ogg": 1.419854,
    "audio-boss/final_boss_z8_2.ogg": 1.041771,
    "audio-boss/final_boss_z8_3.ogg": 0.892604,
    "audio-zombie/zombie_1.ogg": 5.494854,
    "audio-zombie/zombie_2.ogg": 6.490833,
    "audio-zombie/zombie_3.ogg": 4.505729,
    "audio-zombie/zombie_4.ogg": 6.179583,
    "audio-zombie/zombie_5.ogg": 6.741021,
    "audio-boss/world_1.ogg": 7.145979,
    "audio-boss/world_2.ogg": 6.910125,
    "audio-boss/world_3.ogg": 9.398958,
    "audio-boss/bunker_commander_boss_3.ogg": 1.237125,
    "audio-boss/bunker_commander_boss_4.ogg": 1.227458,
    "audio-boss/bunker_commander_boss_5.ogg": 1.697583,
    "audio-boss/bunker_commander_boss_6.ogg": 1.405979,
    "audio-boss/parliament_clerk_1.ogg": 1.397833,
    "audio-boss/parliament_clerk_2.ogg": 1.420417,
    "audio-boss/parliament_clerk_3.ogg": 1.072521,
    "audio-boss/parliament_clerk_4.ogg": 0.963896,
    "audio-boss/parliament_clerk_5.ogg": 1.16375,
    "audio-boss/parliament_clerk_6.ogg": 1.341,
    "audio-boss/parliament_idramo_1.ogg": 1.087708,
    "audio-boss/parliament_idramo_2.ogg": 1.4275,
    "audio-boss/parliament_idramo_3.ogg": 1.725083,
    "audio-boss/parliament_idramo_4.ogg": 1.540104,
    "audio-boss/parliament_idramo_5.ogg": 1.539313,
    "audio-boss/parliament_idramo_6.ogg": 1.361792,
    "audio-boss/parliament_marshal_1.ogg": 1.438125,
    "audio-boss/parliament_marshal_2.ogg": 1.397125,
    "audio-boss/parliament_marshal_3.ogg": 1.078042,
    "audio-boss/parliament_marshal_4.ogg": 1.2835,
    "audio-boss/parliament_marshal_5.ogg": 1.325917,
    "audio-boss/parliament_marshal_6.ogg": 1.115708,
    "audio-boss/parliament_saliveriscia_1.ogg": 1.936313,
    "audio-boss/parliament_saliveriscia_2.ogg": 1.099896,
    "audio-boss/parliament_saliveriscia_3.ogg": 1.214917,
    "audio-boss/parliament_saliveriscia_4.ogg": 1.288583,
    "audio-boss/parliament_saliveriscia_5.ogg": 1.284188,
    "audio-boss/parliament_saliveriscia_6.ogg": 1.432687,
    "audio-boss/parliament_warden_1.ogg": 1.142729,
    "audio-boss/parliament_warden_2.ogg": 1.300958,
    "audio-boss/parliament_warden_3.ogg": 1.222938,
    "audio-boss/parliament_warden_4.ogg": 1.283458,
    "audio-boss/parliament_warden_5.ogg": 1.129771,
    "audio-boss/parliament_warden_6.ogg": 0.924333,
    "audio-hero/aaron_1.ogg": 0.820271,
    "audio-hero/aaron_2.ogg": 1.294479,
    "audio-hero/aaron_3.ogg": 1.001875,
    "audio-hero/aaron_4.ogg": 1.174979,
    "audio-hero/aaron_5.ogg": 1.19825,
    "audio-hero/salo_1.ogg": 1.605729,
    "audio-hero/salo_2.ogg": 1.043813,
    "audio-hero/salo_3.ogg": 1.365042,
    "audio-hero/salo_4.ogg": 1.105583,
    "audio-hero/salo_5.ogg": 0.854125
  }
};
