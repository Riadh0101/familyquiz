// Every text of the app: English / Arabic / French.
const T = {
  app: ["Basira Family Quiz", "مسابقة بصيرة العائلية", "Quiz familial Basira"],
  hero: ["Quiz night on the family sofa", "ليلة المسابقات على أريكة العائلة", "Soirée quiz sur le canapé"],
  heroSub: ["Everybody plays on their own phone. No password, nothing to install.", "كل واحد يلعب من هاتفه. بلا كلمة سر وبلا تثبيت.", "Chacun joue sur son téléphone. Sans mot de passe, rien à installer."],
  hello: ["Hello {0}!", "أهلاً {0}!", "Bonjour {0} !"],
  playTogether: ["Play together", "العبوا معاً", "Jouer ensemble"],
  playTogetherSub: ["Start a game for the family", "ابدأ لعبة للعائلة", "Lancer une partie en famille"],
  haveCode: ["Is a game already open? Type its code", "هل توجد لعبة مفتوحة؟ اكتب رمزها", "Une partie est ouverte ? Tapez son code"],
  join: ["Join", "انضم", "Rejoindre"],
  daily: ["Quiz of the day", "مسابقة اليوم", "Quiz du jour"],
  dailySub: ["7 questions, one try, the same for everybody", "7 أسئلة، محاولة واحدة، نفسها للجميع", "7 questions, un seul essai, les mêmes pour tous"],
  dailyDone: ["Done today: {0} points", "أنجزتها اليوم: {0} نقطة", "Fait aujourd'hui : {0} points"],
  dailyBack: ["A new quiz comes tomorrow.", "مسابقة جديدة غداً.", "Un nouveau quiz demain."],
  dailyBoard: ["Today in the family", "اليوم في العائلة", "Aujourd'hui en famille"],
  alone: ["Play alone", "العب وحدك", "Jouer seul"],
  aloneSub: ["10 questions on your topic, no hurry", "10 أسئلة في موضوعك، بلا استعجال", "10 questions sur ton thème, sans se presser"],
  ranking: ["Family ranking", "ترتيب العائلة", "Classement familial"],
  rankingSub: ["Trophies and points", "الكؤوس والنقاط", "Trophées et points"],
  week: ["Last 7 days", "آخر 7 أيام", "7 derniers jours"], allTime: ["All time", "كل الأوقات", "Depuis toujours"], todayTab: ["Today's quiz", "مسابقة اليوم", "Quiz du jour"],
  rankEmpty: ["Nobody is here yet. Play a game together or do the quiz of the day.", "لا أحد هنا بعد. العبوا معاً أو جرّبوا مسابقة اليوم.", "Personne pour l'instant. Jouez ensemble ou faites le quiz du jour."],
  rankHow: ["Winning a game together gives one trophy. Points come from games together and the quiz of the day.", "الفوز في لعبة جماعية يعطي كأساً. النقاط من الألعاب الجماعية ومسابقة اليوم.", "Gagner une partie ensemble donne un trophée. Les points viennent des parties ensemble et du quiz du jour."],
  back: ["Back", "رجوع", "Retour"], close: ["Close", "إغلاق", "Fermer"], cancel: ["Cancel", "إلغاء", "Annuler"], save: ["Save", "حفظ", "Enregistrer"], yes: ["Yes", "نعم", "Oui"], no: ["No", "لا", "Non"], home: ["Home", "الرئيسية", "Accueil"],
  adminArea: ["Our questions", "أسئلتنا", "Nos questions"],
  // who are you
  who: ["Who are you?", "من أنت؟", "Qui es-tu ?"], yourName: ["Your name", "اسمك", "Ton nom"], pickChar: ["Choose your character", "اختر شخصيتك", "Choisis ton personnage"],
  imKid: ["I am a young child", "أنا طفل صغير", "Je suis un petit enfant"], imKidSub: ["Easier: only 2 answers to choose from", "أسهل: إجابتان فقط للاختيار", "Plus facile : seulement 2 réponses au choix"],
  letsPlay: ["Let's play", "هيا نلعب", "C'est parti"], isItYou: ["There is already a {0}. Is that you?", "يوجد {0} من قبل. هل هذا أنت؟", "Il y a déjà un(e) {0}. C'est toi ?"],
  yesMe: ["Yes, that's me", "نعم، هذا أنا", "Oui, c'est moi"], otherName: ["No, I take another name", "لا، سأختار اسماً آخر", "Non, je prends un autre nom"],
  myCard: ["My card", "بطاقتي", "Ma carte"], editCard: ["Change name or character", "تغيير الاسم أو الشخصية", "Changer le nom ou le personnage"], switchPlayer: ["Another person plays on this phone", "شخص آخر سيلعب على هذا الهاتف", "Une autre personne joue sur ce téléphone"],
  onThisPhone: ["Players on this phone", "لاعبو هذا الهاتف", "Joueurs sur ce téléphone"], newPlayer: ["New player", "لاعب جديد", "Nouveau joueur"],
  stTrophies: ["Trophies", "الكؤوس", "Trophées"], stPoints: ["Points", "النقاط", "Points"], stRight: ["Right answers", "إجابات صحيحة", "Bonnes réponses"], stDays: ["Days in a row", "أيام متتالية", "Jours de suite"],
  // set up
  newGame: ["New game", "لعبة جديدة", "Nouvelle partie"], where: ["Where do you see the questions?", "أين ستظهر الأسئلة؟", "Où voit-on les questions ?"],
  onTv: ["This is the big screen", "هذه هي الشاشة الكبيرة", "C'est le grand écran"], onTvSub: ["TV or laptop shows the game, phones answer", "التلفاز أو الحاسوب يعرض اللعبة والهواتف تجيب", "La télé ou l'ordinateur montre le jeu, les téléphones répondent"],
  onPhones: ["Phones only, I play too", "الهواتف فقط، وأنا ألعب أيضاً", "Téléphones seulement, je joue aussi"], onPhonesSub: ["Everything is on every phone, also far away", "كل شيء على كل هاتف، حتى عن بُعد", "Tout est sur chaque téléphone, même à distance"],
  topics: ["Topics", "المواضيع", "Thèmes"], allTopics: ["All", "الكل", "Tous"], level: ["Level", "المستوى", "Niveau"], easy: ["Easy", "سهل", "Facile"], mixed: ["Mixed", "متنوّع", "Mélangé"], hard: ["Hard", "صعب", "Difficile"],
  howMany: ["Questions", "عدد الأسئلة", "Questions"], minutes: ["about {0} min", "نحو {0} دقائق", "environ {0} min"],
  speed: ["Speed", "السرعة", "Rythme"], relaxed: ["Relaxed", "هادئ", "Tranquille"], normal: ["Normal", "عادي", "Normal"], fast: ["Fast", "سريع", "Rapide"],
  relaxedSub: ["40 seconds, being fast gives nothing", "40 ثانية، والسرعة لا تعطي نقاطاً", "40 secondes, la vitesse ne compte pas"], normalSub: ["20 seconds, a little more for being fast", "20 ثانية، ونقاط إضافية قليلة للأسرع", "20 secondes, un petit bonus de vitesse"], fastSub: ["10 seconds, for champions", "10 ثوانٍ، للأبطال", "10 secondes, pour les champions"],
  special: ["Special rounds", "جولات خاصة", "Manches spéciales"], guessRound: ["Guess the number", "خمّن الرقم", "Devine le nombre"], guessSub: ["The closest wins", "الأقرب يفوز", "Le plus proche gagne"],
  voteRound: ["Family vote", "تصويت العائلة", "Vote de la famille"], voteSub: ["Who in the family...? From 3 players", "من في العائلة...؟ ابتداءً من 3 لاعبين", "Qui dans la famille... ? Dès 3 joueurs"],
  openRoom: ["Open the game", "افتح اللعبة", "Ouvrir la partie"], options: ["Change topics, level and speed", "غيّر المواضيع والمستوى والسرعة", "Changer thèmes, niveau et rythme"],
  // topics
  animals: ["Animals", "الحيوانات", "Animaux"], flags: ["Flags and capitals", "الأعلام والعواصم", "Drapeaux et capitales"], world: ["Around the world", "حول العالم", "Autour du monde"], science: ["Science and space", "العلوم والفضاء", "Science et espace"],
  history: ["History and inventions", "التاريخ والاختراعات", "Histoire et inventions"], food: ["Food", "الطعام", "Cuisine"], sports: ["Sports and games", "الرياضة والألعاب", "Sports et jeux"], riddles: ["Riddles", "الألغاز", "Devinettes"],
  stories: ["Stories and cartoons", "القصص والرسوم المتحركة", "Contes et dessins animés"], numbers: ["Numbers", "الأرقام", "Nombres"], family: ["Our family", "عائلتنا", "Notre famille"], guess: ["Guess the number", "خمّن الرقم", "Devine le nombre"], vote: ["Family vote", "تصويت العائلة", "Vote de la famille"],
  // lobby
  scan: ["Scan with your phone", "امسح الرمز بهاتفك", "Scannez avec votre téléphone"], orOpen: ["or open {0} and type", "أو افتح {0} واكتب", "ou ouvrez {0} et tapez"], code: ["Game code", "رمز اللعبة", "Code de la partie"],
  waitingFirst: ["The sofa is free. Who sits down first?", "الأريكة فارغة. من يجلس أولاً؟", "Le canapé est libre. Qui s'assoit en premier ?"], onSofa: ["{0} on the sofa", "{0} على الأريكة", "{0} sur le canapé"],
  start: ["Start", "ابدأ", "Commencer"], waitBoss: ["You are in! The game starts soon.", "أنت معنا! ستبدأ اللعبة قريباً.", "Tu es dans la partie ! Ça commence bientôt."], jumpHint: ["Tap your character to jump", "المس شخصيتك لتقفز", "Touche ton personnage pour sauter"],
  invite: ["Send an invitation", "أرسل دعوة", "Envoyer une invitation"], inviteText: ["Come and play the family quiz with us! Code {0}", "تعالوا نلعب مسابقة العائلة! الرمز {0}", "Viens jouer au quiz familial avec nous ! Code {0}"], copied: ["Link copied", "تم نسخ الرابط", "Lien copié"],
  removeQ: ["Remove {0} from the game?", "هل تريد إخراج {0} من اللعبة؟", "Retirer {0} de la partie ?"], remove: ["Remove", "إخراج", "Retirer"], settings: ["Game settings", "إعدادات اللعبة", "Réglages de la partie"], readAloud: ["Read the questions aloud", "اقرأ الأسئلة بصوت عالٍ", "Lire les questions à voix haute"],
  leave: ["Leave the game", "مغادرة اللعبة", "Quitter la partie"], leaveQ: ["Leave this game?", "هل تريد مغادرة اللعبة؟", "Quitter cette partie ?"], closeRoomQ: ["Close this game for everybody?", "هل تريد إغلاق اللعبة للجميع؟", "Fermer la partie pour tout le monde ?"], fullscreen: ["Full screen", "ملء الشاشة", "Plein écran"], sound: ["Sound", "الصوت", "Son"],
  // game
  ready: ["Get ready!", "استعدوا!", "Préparez-vous !"], qOf: ["Question {0} of {1}", "السؤال {0} من {1}", "Question {0} sur {1}"], double: ["Last question: double points!", "السؤال الأخير: نقاط مضاعفة!", "Dernière question : points doublés !"],
  listen: ["Listen", "استمع", "Écouter"], sent: ["Your answer is in", "وصلت إجابتك", "Réponse envoyée"], sentWait: ["Waiting for the others...", "ننتظر الآخرين...", "On attend les autres..."], answered: ["{0} of {1} answered", "أجاب {0} من {1}", "{0} sur {1} ont répondu"],
  sendGuess: ["This is my guess", "هذا تخميني", "Voici ma réponse"], voteFor: ["Tap a person", "اختر شخصاً", "Touche une personne"],
  yes1: ["Right!", "صحيح!", "Exact !"], yes2: ["Super!", "رائع!", "Super !"], yes3: ["Well done!", "أحسنت!", "Bravo !"], no1: ["Not this time", "ليس هذه المرة", "Pas cette fois"], no2: ["Almost!", "كدت تصيب!", "Presque !"], noAnswer: ["Time is over", "انتهى الوقت", "Temps écoulé"],
  closest: ["You are the closest!", "أنت الأقرب!", "Tu es le plus proche !"], goodGuess: ["Good guess!", "تخمين جيد!", "Bien deviné !"], farGuess: ["A bit far", "بعيد قليلاً", "Un peu loin"], sameMind: ["The family thinks like you!", "العائلة تفكّر مثلك!", "La famille pense comme toi !"], otherMind: ["The family chose someone else", "العائلة اختارت شخصاً آخر", "La famille a choisi quelqu'un d'autre"],
  rightIs: ["Right answer", "الإجابة الصحيحة", "Bonne réponse"], didYou: ["Did you know?", "هل تعلم؟", "Le savais-tu ?"], votesN: ["Votes: {0}", "الأصوات: {0}", "Votes : {0}"], inRow: ["{0} in a row!", "{0} متتالية!", "{0} de suite !"], points: ["{0} points", "{0} نقطة", "{0} points"],
  standings: ["The ranking", "الترتيب", "Le classement"], place: ["Place {0}", "المركز {0}", "Place {0}"], next: ["Next", "التالي", "Suivant"], pause: ["Pause", "إيقاف مؤقت", "Pause"], goOn: ["Go on", "متابعة", "Continuer"], paused: ["Pause", "استراحة", "Pause"], pausedSub: ["The game waits for you.", "اللعبة تنتظركم.", "Le jeu vous attend."], endGame: ["End the game now", "إنهاء اللعبة الآن", "Terminer la partie"], endQ: ["End the game now and show the winners?", "هل تريد إنهاء اللعبة وعرض الفائزين؟", "Terminer la partie et montrer les gagnants ?"],
  menu: ["Menu", "القائمة", "Menu"],
  // final
  winner: ["{0} wins!", "الفائز: {0}!", "Victoire de {0} !"], winners: ["{0} win!", "الفائزون: {0}!", "Victoire de {0} !"], thanks: ["Thank you for playing!", "شكراً على اللعب!", "Merci d'avoir joué !"], again: ["Play again", "العبوا مرة أخرى", "Rejouer"], change: ["Other questions", "أسئلة أخرى", "Autres questions"], waitAgain: ["Stay here: the next game starts on its own.", "ابقَ هنا: اللعبة التالية تبدأ وحدها.", "Reste ici : la prochaine partie démarre toute seule."],
  aw_winner: ["Champion of the evening", "بطل السهرة", "Champion de la soirée"], aw_fast: ["Fastest fingers", "أسرع أصابع", "Doigts les plus rapides"], aw_streak: ["On fire: {0} in a row", "متألق: {0} متتالية", "En feu : {0} de suite"], aw_guesser: ["Best guesser", "أفضل مخمّن", "Meilleur devineur"], aw_star: ["Star of the family", "نجم العائلة", "Star de la famille"], aw_mind: ["Mind reader", "قارئ الأفكار", "Lit dans les pensées"], aw_jumper: ["Best jumper", "أفضل قافز", "Roi du saut"], aw_smart: ["Clever head", "عقل ذكي", "Tête bien pleine"], aw_heart: ["Heart of the game", "قلب اللعبة", "Cœur de la partie"], aw_brave: ["Never gives up", "لا يستسلم أبداً", "N'abandonne jamais"], aw_team: ["Best company", "أفضل رفقة", "Meilleure compagnie"],
  // solo
  chooseTopic: ["Choose a topic", "اختر موضوعاً", "Choisis un thème"], surprise: ["Surprise me", "فاجئني", "Surprise"], soloDone: ["{0} of {1} right", "{0} من {1} صحيحة", "{0} sur {1} justes"], solo3: ["Wonderful!", "مذهل!", "Magnifique !"], solo2: ["Very good!", "جيد جداً!", "Très bien !"], solo1: ["Good start!", "بداية جيدة!", "Bon début !"], solo0: ["Practice makes perfect", "التمرين يصنع الأبطال", "C'est en jouant qu'on apprend"], another: ["One more round", "جولة أخرى", "Encore une partie"],
  // problems
  noRoom: ["No game has this code. Look at the big screen again.", "لا توجد لعبة بهذا الرمز. انظر إلى الشاشة الكبيرة مرة أخرى.", "Aucune partie avec ce code. Regarde encore le grand écran."], gameOver: ["This game is closed.", "هذه اللعبة مغلقة.", "Cette partie est fermée."], nameLive: ["Somebody is playing with this name right now. Take another name.", "هناك من يلعب بهذا الاسم الآن. اختر اسماً آخر.", "Quelqu'un joue déjà avec ce nom. Prends un autre nom."], roomFull: ["The sofa is full (24 players).", "الأريكة ممتلئة (24 لاعباً).", "Le canapé est plein (24 joueurs)."], kicked: ["You were removed from this game.", "تم إخراجك من هذه اللعبة.", "Tu as été retiré de cette partie."], lost: ["Connection lost. Trying again...", "انقطع الاتصال. نحاول مجدداً...", "Connexion perdue. Nouvel essai..."], netError: ["No connection. Please try again.", "لا يوجد اتصال. حاول مرة أخرى.", "Pas de connexion. Réessaie."], tooMany: ["Too many tries. Please wait a few minutes.", "محاولات كثيرة. انتظر بضع دقائق.", "Trop d'essais. Attends quelques minutes."], badName: ["Please type a name (16 letters at most).", "اكتب اسماً (16 حرفاً على الأكثر).", "Écris un nom (16 lettres maximum)."], noQuestions: ["There are no questions here yet.", "لا توجد أسئلة هنا بعد.", "Il n'y a pas encore de questions ici."], needPlayer: ["At least one player must join first.", "يجب أن ينضم لاعب واحد على الأقل.", "Il faut au moins un joueur."],
  // admin
  adTitle: ["Admin area", "منطقة الإدارة", "Espace admin"], adPass: ["Admin password", "كلمة سر الإدارة", "Mot de passe admin"], adEnter: ["Open", "دخول", "Ouvrir"], adWrong: ["This password is not right.", "كلمة السر غير صحيحة.", "Mot de passe incorrect."], adOut: ["Log out", "خروج", "Se déconnecter"], adOwn: ["Our questions", "أسئلتنا", "Nos questions"], adBank: ["Ready questions", "الأسئلة الجاهزة", "Questions prêtes"], adPlayers: ["Players", "اللاعبون", "Joueurs"],
  adOwnIntro: ["Questions about your own family are the most fun. Write one, add a photo if you like, and it comes up in the next game.", "الأسئلة عن عائلتكم هي الأمتع. اكتب سؤالاً وأضف صورة إن أردت، وسيظهر في اللعبة القادمة.", "Les questions sur votre famille sont les plus drôles. Écrivez-en une, avec une photo si vous voulez : elle arrive dès la prochaine partie."],
  adNew: ["New question", "سؤال جديد", "Nouvelle question"], adEdit: ["Change question", "تعديل السؤال", "Modifier la question"], adIdeas: ["Ideas, tap one to start", "أفكار، المس واحدة لتبدأ", "Idées, touche pour commencer"],
  idea1: ["Where was ... born?", "أين وُلد ...؟", "Où est né(e) ... ?"], idea2: ["Who is this in the photo?", "من هذا في الصورة؟", "Qui est-ce sur la photo ?"], idea3: ["What is ...'s favourite food?", "ما الطعام المفضل عند ...؟", "Quel est le plat préféré de ... ?"], idea4: ["In which year did our parents marry?", "في أي سنة تزوّج والدانا؟", "En quelle année nos parents se sont-ils mariés ?"], idea5: ["What did ... want to be as a child?", "ماذا كان ... يريد أن يصبح في صغره؟", "Que voulait devenir ... quand il était petit ?"],
  fText: ["Question", "السؤال", "Question"], fRight: ["Right answer", "الإجابة الصحيحة", "Bonne réponse"], fWrong: ["Wrong answer {0}", "إجابة خاطئة {0}", "Mauvaise réponse {0}"], fOptional: ["not needed", "اختياري", "facultatif"], fFact: ["Did you know? A short story for after the answer", "هل تعلم؟ قصة قصيرة بعد الإجابة", "Le savais-tu ? Une petite histoire après la réponse"], fPhoto: ["Add a photo", "أضف صورة", "Ajouter une photo"], fPhotoOff: ["Remove photo", "احذف الصورة", "Retirer la photo"], fLangs: ["One language is enough. The others are not needed.", "لغة واحدة تكفي، والباقي اختياري.", "Une seule langue suffit. Les autres sont facultatives."], fTopic: ["Topic", "الموضوع", "Thème"],
  adNoText: ["Please write the question.", "اكتب السؤال من فضلك.", "Écris la question, s'il te plaît."], adNoOptions: ["Please write the right answer and at least one wrong answer.", "اكتب الإجابة الصحيحة وإجابة خاطئة واحدة على الأقل.", "Écris la bonne réponse et au moins une mauvaise."], adSame: ["Two answers are the same.", "هناك إجابتان متطابقتان.", "Deux réponses sont identiques."], adBadPhoto: ["This picture cannot be used. Try a JPG or PNG photo.", "لا يمكن استعمال هذه الصورة. جرّب صورة JPG أو PNG.", "Cette image ne marche pas. Essaie une photo JPG ou PNG."], adSaved: ["Saved", "تم الحفظ", "Enregistré"], adDelQ: ["Delete this question?", "هل تريد حذف هذا السؤال؟", "Supprimer cette question ?"], adDel: ["Delete", "حذف", "Supprimer"], adDelP: ["Delete {0} with all points and trophies?", "هل تريد حذف {0} مع كل النقاط والكؤوس؟", "Supprimer {0} avec tous ses points et trophées ?"], adRename: ["Change the name", "تغيير الاسم", "Changer le nom"], adSearch: ["Search in {0} questions", "ابحث في {0} سؤالاً", "Chercher parmi {0} questions"], adBankIntro: ["Switch off a question you do not like. Flags, capitals and sums are made by the app itself.", "أوقف أي سؤال لا يعجبك. الأعلام والعواصم والحساب يصنعها التطبيق بنفسه.", "Désactive une question qui ne te plaît pas. Drapeaux, capitales et calculs sont créés par l'appli."], adOnOff: ["Use this question", "استعمل هذا السؤال", "Utiliser cette question"], adNoneOwn: ["No own questions yet.", "لا توجد أسئلة خاصة بعد.", "Pas encore de questions à vous."], adNobody: ["Nobody has played yet.", "لم يلعب أحد بعد.", "Personne n'a encore joué."], adGames: ["Games: {0} · Points: {1}", "الألعاب: {0} · النقاط: {1}", "Parties : {0} · Points : {1}"], adMore: ["Show more", "عرض المزيد", "Afficher plus"], adKid: ["child", "طفل", "enfant"],
};
export const LANGS = ["en", "ar", "fr"];
export const LANG_NAMES = { en: "English", ar: "العربية", fr: "Français" };
let lang = localStorage.getItem("fq.lang");
if (!LANGS.includes(lang)) lang = (navigator.languages || [navigator.language || "en"]).map((x) => x.slice(0, 2)).find((x) => LANGS.includes(x)) || "en";

export const getLang = () => lang;
export function setLang(value) { lang = value; localStorage.setItem("fq.lang", value); applyLang(); }
export function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = t("app");
}
export function t(key, ...args) {
  const row = T[key];
  if (!row) return key;
  return row[LANGS.indexOf(lang)].replace(/\{(\d)\}/g, (_, i) => args[i]);
}
export const num = (n) => Number(n).toLocaleString(lang === "fr" ? "fr-FR" : "en-US"); // the same digits in all three languages
export const ALL_TEXTS = T;
