"use strict";

// Every word the app itself shows, in the nine reading languages. The book's
// own words come from the book. Every language carries every key; a test
// holds them equal.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Strings = factory();
})(this, function () {
  var LANGS = [
    { code: "en", name: "English" },
    { code: "fr", name: "Français" },
    { code: "es", name: "Español" },
    { code: "pt", name: "Português" },
    { code: "sw", name: "Kiswahili" },
    { code: "yo", name: "Yorùbá" },
    { code: "ha", name: "Hausa" },
    { code: "ar", name: "العربية", dir: "rtl" },
    { code: "jam", name: "Patwa" }
  ];

  var T = {
    en: {
      series: "Picture Books", seriesFor: "Picture Books for", subject: "Maths", strap: "Ask a question. Get a book.",
      question: "Question", placeholder: "e.g. what is a fraction",
      ages: "Ages", agesBand: "Ages {a}", ageRange: { "4-6": "4 to 6", "6-8": "6 to 8", "9-11": "9 to 11" },
      level: "Level", levelN: "Level {n}", readIn: "Read in", open: "Open", making: "Making the book.",
      begin: "Begin", seriesRow: "Series", language: "Language", made: "Made", cover: "Cover", youAsked: "You asked",
      readToMe: "Read to me", iWillRead: "I will read", pause: "Pause", speed: "Speed", slow: "Slow", normal: "Normal", fast: "Fast",
      back: "Back", next: "Next", pageOf: "Page {n} of {N}", nOf: "{n} of {N}", questionOf: "Question {n} of {N}",
      newWord: "New word", hear: "Hear it", nextStep: "Next step", answer: "Answer", tryAtHome: "Try at home", book: "Book",
      right: "Right", notThis: "Not this one", yes: "Yes.", readIt: "Read it", quiz: "Quiz", answers: "Answers",
      backTitle: "Picture Books for {s}, ages {a}", inSeries: "In this series", save: "Save", newQuestion: "New question",
      saveTitle: "Save this book", webPage: "Web page", pdf: "PDF",
      close: "Close", saved: "Saved.",
      examples: ["What is a fraction?", "How do I tell the time?", "How does sharing work?", "How many sides does a hexagon have?", "What comes next in a pattern?"],
      err: {
        type_first: "Type a question first.", too_long: "That question is too long.", bad_choice: "That choice is not available.",
        cut: "The book was cut short. Try again.", unavailable: "Books are not available right now.",
        too_many: "Too many books. Wait a minute.",
        timeout: "The book took too long. Try again.", unreachable: "The book took too long. Try again.",
        failed: "The book could not be written. Try again.", not_ready: "The book was not ready. Try again.",
        error: "Something went wrong. Try again."
      }
    },
    fr: {
      series: "Livres d'images", seriesFor: "Livres d'images pour", subject: "Mathématiques", strap: "Pose une question. Reçois un livre.",
      question: "Question", placeholder: "ex. c'est quoi une fraction",
      ages: "Âges", agesBand: "{a} ans", ageRange: { "4-6": "4 à 6", "6-8": "6 à 8", "9-11": "9 à 11" },
      level: "Niveau", levelN: "Niveau {n}", readIn: "Lire en", open: "Ouvrir", making: "Le livre arrive.",
      begin: "Commencer", seriesRow: "Collection", language: "Langue", made: "Fait le", cover: "Couverture", youAsked: "Ta question",
      readToMe: "Lis-moi", iWillRead: "Je lis seul", pause: "Pause", speed: "Vitesse", slow: "Lent", normal: "Normal", fast: "Rapide",
      back: "Retour", next: "Suivant", pageOf: "Page {n} sur {N}", nOf: "{n} sur {N}", questionOf: "Question {n} sur {N}",
      newWord: "Mot nouveau", hear: "Écouter", nextStep: "Étape suivante", answer: "Réponse", tryAtHome: "À essayer", book: "Livre",
      right: "Juste", notThis: "Pas celle-ci", yes: "Oui.", readIt: "Lire", quiz: "Quiz", answers: "Réponses",
      backTitle: "Livres d'images : {s}, {a} ans", inSeries: "Dans la collection", save: "Enregistrer", newQuestion: "Nouvelle question",
      saveTitle: "Enregistrer ce livre", webPage: "Page web", pdf: "PDF",
      close: "Fermer", saved: "Enregistré.",
      examples: ["C'est quoi une fraction ?", "Comment lire l'heure ?", "Comment partager en parts égales ?", "Combien de côtés a un hexagone ?", "Qu'est-ce qui vient ensuite dans une suite ?"],
      err: {
        type_first: "Écris d'abord une question.", too_long: "Cette question est trop longue.", bad_choice: "Ce choix n'est pas disponible.",
        cut: "Le livre a été coupé. Réessaie.", unavailable: "Les livres ne sont pas disponibles.",
        too_many: "Trop de livres. Attends une minute.",
        timeout: "Le livre a pris trop de temps. Réessaie.", unreachable: "Le livre a pris trop de temps. Réessaie.",
        failed: "Le livre n'a pas pu être écrit. Réessaie.", not_ready: "Le livre n'était pas prêt. Réessaie.",
        error: "Un problème est survenu. Réessaie."
      }
    },
    es: {
      series: "Libros ilustrados", seriesFor: "Libros ilustrados de", subject: "Matemáticas", strap: "Haz una pregunta. Recibe un libro.",
      question: "Pregunta", placeholder: "p. ej. qué es una fracción",
      ages: "Edades", agesBand: "{a} años", ageRange: { "4-6": "4 a 6", "6-8": "6 a 8", "9-11": "9 a 11" },
      level: "Nivel", levelN: "Nivel {n}", readIn: "Leer en", open: "Abrir", making: "Haciendo el libro.",
      begin: "Empezar", seriesRow: "Colección", language: "Idioma", made: "Hecho", cover: "Portada", youAsked: "Tu pregunta",
      readToMe: "Léemelo", iWillRead: "Leo yo", pause: "Pausa", speed: "Velocidad", slow: "Lento", normal: "Normal", fast: "Rápido",
      back: "Atrás", next: "Siguiente", pageOf: "Página {n} de {N}", nOf: "{n} de {N}", questionOf: "Pregunta {n} de {N}",
      newWord: "Palabra nueva", hear: "Escuchar", nextStep: "Siguiente paso", answer: "Respuesta", tryAtHome: "Prueba en casa", book: "Libro",
      right: "Correcto", notThis: "Esta no", yes: "Sí.", readIt: "Leer", quiz: "Preguntas", answers: "Respuestas",
      backTitle: "Libros ilustrados de {s}, {a} años", inSeries: "En esta colección", save: "Guardar", newQuestion: "Nueva pregunta",
      saveTitle: "Guardar este libro", webPage: "Página web", pdf: "PDF",
      close: "Cerrar", saved: "Guardado.",
      examples: ["¿Qué es una fracción?", "¿Cómo se lee la hora?", "¿Cómo se reparte en partes iguales?", "¿Cuántos lados tiene un hexágono?", "¿Qué sigue en un patrón?"],
      err: {
        type_first: "Escribe una pregunta primero.", too_long: "Esa pregunta es muy larga.", bad_choice: "Esa opción no está disponible.",
        cut: "El libro quedó cortado. Inténtalo de nuevo.", unavailable: "Los libros no están disponibles ahora.",
        too_many: "Demasiados libros. Espera un minuto.",
        timeout: "El libro tardó demasiado. Inténtalo de nuevo.", unreachable: "El libro tardó demasiado. Inténtalo de nuevo.",
        failed: "No se pudo escribir el libro. Inténtalo de nuevo.", not_ready: "El libro no estaba listo. Inténtalo de nuevo.",
        error: "Algo salió mal. Inténtalo de nuevo."
      }
    },
    pt: {
      series: "Livros ilustrados", seriesFor: "Livros ilustrados de", subject: "Matemática", strap: "Faça uma pergunta. Ganhe um livro.",
      question: "Pergunta", placeholder: "ex. o que é uma fração",
      ages: "Idades", agesBand: "{a} anos", ageRange: { "4-6": "4 a 6", "6-8": "6 a 8", "9-11": "9 a 11" },
      level: "Nível", levelN: "Nível {n}", readIn: "Ler em", open: "Abrir", making: "Fazendo o livro.",
      begin: "Começar", seriesRow: "Coleção", language: "Idioma", made: "Feito em", cover: "Capa", youAsked: "Sua pergunta",
      readToMe: "Leia para mim", iWillRead: "Eu leio", pause: "Pausa", speed: "Velocidade", slow: "Devagar", normal: "Normal", fast: "Rápido",
      back: "Voltar", next: "Próximo", pageOf: "Página {n} de {N}", nOf: "{n} de {N}", questionOf: "Pergunta {n} de {N}",
      newWord: "Palavra nova", hear: "Ouvir", nextStep: "Próximo passo", answer: "Resposta", tryAtHome: "Tente em casa", book: "Livro",
      right: "Certo", notThis: "Não é esta", yes: "Sim.", readIt: "Ler", quiz: "Quiz", answers: "Respostas",
      backTitle: "Livros ilustrados de {s}, {a} anos", inSeries: "Nesta coleção", save: "Salvar", newQuestion: "Nova pergunta",
      saveTitle: "Salvar este livro", webPage: "Página web", pdf: "PDF",
      close: "Fechar", saved: "Salvo.",
      examples: ["O que é uma fração?", "Como ver as horas?", "Como dividir em partes iguais?", "Quantos lados tem um hexágono?", "O que vem depois numa sequência?"],
      err: {
        type_first: "Escreva uma pergunta primeiro.", too_long: "Essa pergunta é longa demais.", bad_choice: "Essa opção não está disponível.",
        cut: "O livro foi cortado. Tente de novo.", unavailable: "Os livros não estão disponíveis agora.",
        too_many: "Livros demais. Espere um minuto.",
        timeout: "O livro demorou demais. Tente de novo.", unreachable: "O livro demorou demais. Tente de novo.",
        failed: "Não foi possível escrever o livro. Tente de novo.", not_ready: "O livro não ficou pronto. Tente de novo.",
        error: "Algo deu errado. Tente de novo."
      }
    },
    sw: {
      series: "Vitabu vya Picha", seriesFor: "Vitabu vya Picha vya", subject: "Hisabati", strap: "Uliza swali. Pata kitabu.",
      question: "Swali", placeholder: "mf. sehemu ni nini",
      ages: "Umri", agesBand: "Umri {a}", ageRange: { "4-6": "4 hadi 6", "6-8": "6 hadi 8", "9-11": "9 hadi 11" },
      level: "Kiwango", levelN: "Kiwango {n}", readIn: "Soma kwa", open: "Fungua", making: "Kitabu kinaandaliwa.",
      begin: "Anza", seriesRow: "Mfululizo", language: "Lugha", made: "Kimetengenezwa", cover: "Jalada", youAsked: "Uliuliza",
      readToMe: "Nisomee", iWillRead: "Nitasoma mwenyewe", pause: "Simamisha", speed: "Kasi", slow: "Polepole", normal: "Kawaida", fast: "Haraka",
      back: "Rudi", next: "Endelea", pageOf: "Ukurasa {n} kati ya {N}", nOf: "{n} kati ya {N}", questionOf: "Swali {n} kati ya {N}",
      newWord: "Neno jipya", hear: "Sikiliza", nextStep: "Hatua inayofuata", answer: "Jibu", tryAtHome: "Jaribu nyumbani", book: "Kitabu",
      right: "Sahihi", notThis: "Siyo hili", yes: "Ndiyo.", readIt: "Soma", quiz: "Maswali", answers: "Majibu",
      backTitle: "Vitabu vya Picha vya {s}, umri {a}", inSeries: "Katika mfululizo huu", save: "Hifadhi", newQuestion: "Swali jipya",
      saveTitle: "Hifadhi kitabu hiki", webPage: "Ukurasa wa wavuti", pdf: "PDF",
      close: "Funga", saved: "Imehifadhiwa.",
      examples: ["Sehemu ni nini?", "Tunasomaje saa?", "Tunagawanyaje kwa usawa?", "Pembesita ina pande ngapi?", "Nini kinafuata katika ruwaza?"],
      err: {
        type_first: "Andika swali kwanza.", too_long: "Swali hilo ni refu mno.", bad_choice: "Chaguo hilo halipatikani.",
        cut: "Kitabu kilikatika. Jaribu tena.", unavailable: "Vitabu havipatikani sasa.",
        too_many: "Vitabu vingi mno. Subiri dakika moja.",
        timeout: "Kitabu kilichelewa mno. Jaribu tena.", unreachable: "Kitabu kilichelewa mno. Jaribu tena.",
        failed: "Kitabu hakikuweza kuandikwa. Jaribu tena.", not_ready: "Kitabu hakikuwa tayari. Jaribu tena.",
        error: "Kuna tatizo. Jaribu tena."
      }
    },
    yo: {
      series: "Ìwé Àwòrán", seriesFor: "Ìwé Àwòrán fún", subject: "Ìṣirò", strap: "Béèrè ìbéèrè. Gba ìwé.",
      question: "Ìbéèrè", placeholder: "àpẹẹrẹ: kí ni ìdá",
      ages: "Ọjọ́ orí", agesBand: "Ọjọ́ orí {a}", ageRange: { "4-6": "4 sí 6", "6-8": "6 sí 8", "9-11": "9 sí 11" },
      level: "Ipele", levelN: "Ipele {n}", readIn: "Kà ní", open: "Ṣí", making: "À ń ṣe ìwé náà.",
      begin: "Bẹ̀rẹ̀", seriesRow: "Àkójọ", language: "Èdè", made: "Ọjọ́ tí a ṣe é", cover: "Èèpo ìwé", youAsked: "O béèrè",
      readToMe: "Kà á fún mi", iWillRead: "Màá kà á", pause: "Dúró", speed: "Ìyára", slow: "Díẹ̀díẹ̀", normal: "Déédé", fast: "Kíákíá",
      back: "Padà", next: "Tókàn", pageOf: "Ojú ìwé {n} nínú {N}", nOf: "{n} nínú {N}", questionOf: "Ìbéèrè {n} nínú {N}",
      newWord: "Ọ̀rọ̀ tuntun", hear: "Gbọ́", nextStep: "Ìgbésẹ̀ tókàn", answer: "Ìdáhùn", tryAtHome: "Gbìyànjú nílé", book: "Ìwé",
      right: "Ó tọ̀nà", notThis: "Kì í ṣe èyí", yes: "Bẹ́ẹ̀ni.", readIt: "Kà á", quiz: "Ìdánwò", answers: "Àwọn ìdáhùn",
      backTitle: "Ìwé Àwòrán fún {s}, ọjọ́ orí {a}", inSeries: "Nínú àkójọ yìí", save: "Fi pamọ́", newQuestion: "Ìbéèrè tuntun",
      saveTitle: "Fi ìwé yìí pamọ́", webPage: "Ojú ewé wẹ́ẹ̀bù", pdf: "PDF",
      close: "Pa á dé", saved: "A ti fi pamọ́.",
      examples: ["Kí ni ìdá?", "Báwo ni a ṣe ń ka aago?", "Báwo ni a ṣe ń pín nǹkan dọ́gba?", "Ẹ̀gbẹ́ mélòó ni onígun mẹ́fà ní?", "Kí ló ń bọ̀ lẹ́yìn nínú àpẹẹrẹ?"],
      err: {
        type_first: "Kọ ìbéèrè kan ná.", too_long: "Ìbéèrè yẹn ti gùn jù.", bad_choice: "Àṣàyàn yẹn kò sí.",
        cut: "Ìwé náà kò parí. Tún gbìyànjú.", unavailable: "Ìwé kò sí báyìí.",
        too_many: "Ìwé ti pọ̀ jù. Dúró fún ìṣẹ́jú kan.",
        timeout: "Ìwé náà pẹ́ jù. Tún gbìyànjú.", unreachable: "Ìwé náà pẹ́ jù. Tún gbìyànjú.",
        failed: "A kò lè kọ ìwé náà. Tún gbìyànjú.", not_ready: "Ìwé náà kò tíì ṣe tán. Tún gbìyànjú.",
        error: "Nǹkan kan ṣẹlẹ̀. Tún gbìyànjú."
      }
    },
    ha: {
      series: "Littattafan Hoto", seriesFor: "Littattafan Hoto na", subject: "Lissafi", strap: "Yi tambaya. Sami littafi.",
      question: "Tambaya", placeholder: "misali mene ne juzu'i",
      ages: "Shekaru", agesBand: "Shekaru {a}", ageRange: { "4-6": "4 zuwa 6", "6-8": "6 zuwa 8", "9-11": "9 zuwa 11" },
      level: "Mataki", levelN: "Mataki {n}", readIn: "Karanta da", open: "Buɗe", making: "Ana yin littafin.",
      begin: "Fara", seriesRow: "Jerin", language: "Harshe", made: "An yi shi", cover: "Bango", youAsked: "Ka tambaya",
      readToMe: "Karanta mini", iWillRead: "Zan karanta", pause: "Dakata", speed: "Gudu", slow: "A hankali", normal: "Daidai", fast: "Da sauri",
      back: "Koma", next: "Gaba", pageOf: "Shafi {n} cikin {N}", nOf: "{n} cikin {N}", questionOf: "Tambaya {n} cikin {N}",
      newWord: "Sabuwar kalma", hear: "Saurara", nextStep: "Mataki na gaba", answer: "Amsa", tryAtHome: "Gwada a gida", book: "Littafi",
      right: "Daidai ne", notThis: "Ba wannan ba", yes: "I.", readIt: "Karanta", quiz: "Jarrabawa", answers: "Amsoshi",
      backTitle: "Littattafan Hoto na {s}, shekaru {a}", inSeries: "A cikin wannan jerin", save: "Ajiye", newQuestion: "Sabuwar tambaya",
      saveTitle: "Ajiye wannan littafi", webPage: "Shafin yanar gizo", pdf: "PDF",
      close: "Rufe", saved: "An ajiye.",
      examples: ["Mene ne juzu'i?", "Yaya ake karanta agogo?", "Yaya ake raba abu daidai?", "Gefe nawa ne alwatika ke da su?", "Me ke zuwa na gaba a jeri?"],
      err: {
        type_first: "Rubuta tambaya tukuna.", too_long: "Wannan tambayar ta yi tsawo.", bad_choice: "Wannan zaɓi babu shi.",
        cut: "Littafin ya katse. Sake gwadawa.", unavailable: "Babu littattafai yanzu.",
        too_many: "Littattafai sun yi yawa. Jira minti ɗaya.",
        timeout: "Littafin ya daɗe sosai. Sake gwadawa.", unreachable: "Littafin ya daɗe sosai. Sake gwadawa.",
        failed: "Ba a iya rubuta littafin ba. Sake gwadawa.", not_ready: "Littafin bai kammala ba. Sake gwadawa.",
        error: "Wani abu ya faru. Sake gwadawa."
      }
    },
    ar: {
      series: "كتب مصوّرة", seriesFor: "كتب مصوّرة في", subject: "الرياضيات", strap: "اسأل سؤالاً. احصل على كتاب.",
      question: "السؤال", placeholder: "مثلاً: ما هو الكسر",
      ages: "الأعمار", agesBand: "الأعمار {a}", ageRange: { "4-6": "4 إلى 6", "6-8": "6 إلى 8", "9-11": "9 إلى 11" },
      level: "المستوى", levelN: "المستوى {n}", readIn: "اقرأ بـ", open: "افتح", making: "يجري إعداد الكتاب.",
      begin: "ابدأ", seriesRow: "السلسلة", language: "اللغة", made: "تاريخ الإعداد", cover: "الغلاف", youAsked: "سألت",
      readToMe: "اقرأ لي", iWillRead: "سأقرأ بنفسي", pause: "إيقاف", speed: "السرعة", slow: "بطيء", normal: "عادي", fast: "سريع",
      back: "رجوع", next: "التالي", pageOf: "صفحة {n} من {N}", nOf: "{n} من {N}", questionOf: "سؤال {n} من {N}",
      newWord: "كلمة جديدة", hear: "استمع", nextStep: "الخطوة التالية", answer: "الجواب", tryAtHome: "جرّب في البيت", book: "الكتاب",
      right: "صحيح", notThis: "ليس هذا", yes: "نعم.", readIt: "اقرأها", quiz: "اختبار", answers: "الأجوبة",
      backTitle: "كتب مصوّرة في {s}، الأعمار {a}", inSeries: "في هذه السلسلة", save: "حفظ", newQuestion: "سؤال جديد",
      saveTitle: "احفظ هذا الكتاب", webPage: "صفحة ويب", pdf: "PDF",
      close: "إغلاق", saved: "تم الحفظ.",
      examples: ["ما هو الكسر؟", "كيف أقرأ الساعة؟", "كيف نقسم الأشياء بالتساوي؟", "كم ضلعاً للشكل السداسي؟", "ما الذي يأتي بعد ذلك في النمط؟"],
      err: {
        type_first: "اكتب سؤالاً أولاً.", too_long: "هذا السؤال طويل جداً.", bad_choice: "هذا الخيار غير متاح.",
        cut: "انقطع الكتاب. حاول مرة أخرى.", unavailable: "الكتب غير متاحة الآن.",
        too_many: "كتب كثيرة جداً. انتظر دقيقة.",
        timeout: "استغرق الكتاب وقتاً طويلاً. حاول مرة أخرى.", unreachable: "استغرق الكتاب وقتاً طويلاً. حاول مرة أخرى.",
        failed: "تعذّرت كتابة الكتاب. حاول مرة أخرى.", not_ready: "لم يكن الكتاب جاهزاً. حاول مرة أخرى.",
        error: "حدث خطأ. حاول مرة أخرى."
      }
    },
    jam: {
      series: "Piktcha Buk dem", seriesFor: "Piktcha Buk dem fi", subject: "Maths", strap: "Aks a kwestian. Get a buk.",
      question: "Kwestian", placeholder: "e.g. wa a fraksyan",
      ages: "Iyaz", agesBand: "Iyaz {a}", ageRange: { "4-6": "4 tu 6", "6-8": "6 tu 8", "9-11": "9 tu 11" },
      level: "Levl", levelN: "Levl {n}", readIn: "Riid iina", open: "Opn", making: "Wi a mek di buk.",
      begin: "Biginn", seriesRow: "Siriiz", language: "Langgwij", made: "Mek", cover: "Kova", youAsked: "Yu aks",
      readToMe: "Riid tu mi", iWillRead: "Mi wi riid", pause: "Hol awn", speed: "Spiid", slow: "Slo", normal: "Nuomal", fast: "Fas",
      back: "Bak", next: "Neks", pageOf: "Piej {n} a {N}", nOf: "{n} a {N}", questionOf: "Kwestian {n} a {N}",
      newWord: "Nyuu wod", hear: "Yer it", nextStep: "Neks step", answer: "Ansa", tryAtHome: "Trai a yaad", book: "Buk",
      right: "Rait", notThis: "No dis wan", yes: "Yes.", readIt: "Riid it", quiz: "Kwiz", answers: "Ansa dem",
      backTitle: "Piktcha Buk dem fi {s}, iyaz {a}", inSeries: "Iina dis siriiz", save: "Siev", newQuestion: "Nyuu kwestian",
      saveTitle: "Siev dis buk", webPage: "Web piej", pdf: "PDF",
      close: "Shut", saved: "Siev dun.",
      examples: ["Wa a fraksyan?", "Ou mi fi tel di taim?", "Ou fi shier op egzakli?", "Ou mieni sait a hegzagan av?", "Wa kom neks iina a patn?"],
      err: {
        type_first: "Taip a kwestian fos.", too_long: "Dat kwestian tuu lang.", bad_choice: "Dat chois no deh yah.",
        cut: "Di buk kot shaat. Trai agen.", unavailable: "Buk dem no deh yah rait nuo.",
        too_many: "Tuu plenti buk dem. Wiet wan minit.",
        timeout: "Di buk tek tuu lang. Trai agen.", unreachable: "Di buk tek tuu lang. Trai agen.",
        failed: "Wi no kud rait di buk. Trai agen.", not_ready: "Di buk no redi. Trai agen.",
        error: "Someting go rang. Trai agen."
      }
    }
  };

  function table(code) { return T[code] || T.en; }

  // One string, with {name} slots filled from `vars`.
  function fill(text, vars) {
    return String(text).replace(/\{(\w+)\}/g, function (all, k) { return vars && vars[k] !== undefined ? vars[k] : all; });
  }

  function lang(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }

  return { LANGS: LANGS, TABLE: T, table: table, fill: fill, lang: lang };
});
