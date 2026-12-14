/**
 * What relatives are called in the major languages of India. A relation is a path of steps from
 * the person: F father, M mother, B brother, Z sister, S son, D daughter, H husband, W wife;
 * + and - mark a sibling older or younger. Usage differs between regions and families, so these
 * are common forms, not the only correct ones.
 */
export const LANGUAGES = [
  ['en', 'English'],
  ['hi', 'हिन्दी Hindi'],
  ['bn', 'বাংলা Bengali'],
  ['ur', 'اردو Urdu'],
  ['pa', 'ਪੰਜਾਬੀ Punjabi'],
  ['mr', 'मराठी Marathi'],
  ['gu', 'ગુજરાતી Gujarati'],
  ['ta', 'தமிழ் Tamil'],
  ['te', 'తెలుగు Telugu'],
  ['kn', 'ಕನ್ನಡ Kannada'],
  ['ml', 'മലയാളം Malayalam'],
  ['or', 'ଓଡ଼ିଆ Odia'],
] as const;
export type Language = (typeof LANGUAGES)[number][0];
const ORDER = LANGUAGES.slice(1).map(([code]) => code);

// Each row: path, then "script~roman" for hi|bn|ur|pa|mr|gu|ta|te|kn|ml|or.
const TABLE = `
F|पिता / पापा~Pita / Papa|বাবা~Baba|ابو / والد~Abbu / Walid|ਪਿਤਾ / ਭਾਪਾ~Pita / Bhapa|वडील / बाबा~Vadil / Baba|પિતા / પપ્પા~Pita / Pappa|அப்பா~Appa|నాన్న~Nanna|ಅಪ್ಪ~Appa|അച്ഛൻ~Achan|ବାପା~Bapa
M|माँ~Maa|মা~Maa|امی / والدہ~Ammi / Walida|ਮਾਂ / ਬੇਬੇ~Maa / Bebe|आई~Aai|મા / બા~Maa / Ba|அம்மா~Amma|అమ్మ~Amma|ಅಮ್ಮ~Amma|അമ്മ~Amma|ବୋଉ / ମା~Bou / Maa
B+|भैया~Bhaiya|দাদা~Dada|بھائی جان~Bhai Jaan|ਵੀਰ ਜੀ / ਭਾਜੀ~Veer ji / Bhaaji|दादा~Dada|મોટા ભાઈ~Mota Bhai|அண்ணன்~Annan|అన్న~Anna|ಅಣ್ಣ~Anna|ചേട്ടൻ~Chettan|ଭାଇନା / ନନା~Bhaina / Nana
B-|छोटा भाई~Chhota Bhai|ভাই~Bhai|چھوٹا بھائی~Chhota Bhai|ਛੋਟਾ ਵੀਰ~Chhota Veer|धाकटा भाऊ~Dhakta Bhau|નાનો ભાઈ~Nano Bhai|தம்பி~Thambi|తమ్ముడు~Thammudu|ತಮ್ಮ~Thamma|അനിയൻ~Aniyan|ସାନ ଭାଇ~Sana Bhai
Z+|दीदी / जीजी~Didi / Jiji|দিদি~Didi|آپا / باجی~Aapa / Baji|ਭੈਣ ਜੀ / ਦੀਦੀ~Bhain ji / Didi|ताई~Tai|મોટી બહેન~Moti Bahen|அக்கா~Akka|అక్క~Akka|ಅಕ್ಕ~Akka|ചേച്ചി~Chechi|ନାନୀ / ଅପା~Nani / Apa
Z-|छोटी बहन~Chhoti Behan|বোন~Bon|چھوٹی بہن~Chhoti Behan|ਛੋਟੀ ਭੈਣ~Chhoti Bhain|धाकटी बहीण~Dhakti Bahin|નાની બહેન~Nani Bahen|தங்கை~Thangai|చెల్లి~Chelli|ತಂಗಿ~Thangi|അനിയത്തി~Aniyathi|ସାନ ଭଉଣୀ~Sana Bhauni
S|बेटा~Beta|ছেলে~Chhele|بیٹا~Beta|ਪੁੱਤਰ~Puttar|मुलगा~Mulga|દીકરો~Dikro|மகன்~Magan|కొడుకు~Koduku|ಮಗ~Maga|മകൻ~Makan|ପୁଅ~Pua
D|बेटी~Beti|মেয়ে~Meye|بیٹی~Beti|ਧੀ~Dhee|मुलगी~Mulgi|દીકરી~Dikri|மகள்~Magal|కూతురు~Kuthuru|ಮಗಳು~Magalu|മകൾ~Makal|ଝିଅ~Jhia
H|पति~Pati|স্বামী / বর~Swami / Bor|شوہر~Shohar|ਪਤੀ / ਘਰਵਾਲਾ~Pati / Gharwala|नवरा~Navra|પતિ~Pati|கணவர்~Kanavar|భర్త~Bharta|ಗಂಡ~Ganda|ഭർത്താവ്~Bharthavu|ସ୍ୱାମୀ~Swami
W|पत्नी~Patni|স্ত্রী / বউ~Stri / Bou|بیوی~Biwi|ਪਤਨੀ / ਘਰਵਾਲੀ~Patni / Gharwali|बायको~Bayko|પત્ની~Patni|மனைவி~Manaivi|భార్య~Bharya|ಹೆಂಡತಿ~Hendathi|ഭാര്യ~Bharya|ସ୍ତ୍ରୀ~Stri
FF|दादा~Dada|ঠাকুরদা / দাদু~Thakurda / Dadu|دادا~Dada|ਦਾਦਾ / ਬਾਬਾ~Dada / Baba|आजोबा~Ajoba|દાદા~Dada|தாத்தா~Thatha|తాత~Thatha|ಅಜ್ಜ~Ajja|അച്ഛാച്ഛൻ / മുത്തശ്ശൻ~Achachan / Muthassan|ଜେଜେବାପା~Jejebapa
FM|दादी~Dadi|ঠাকুমা~Thakuma|دادی~Dadi|ਦਾਦੀ~Dadi|आजी~Aaji|દાદી / બા~Dadi / Ba|பாட்டி~Paatti|నానమ్మ / బామ్మ~Nanamma / Bamma|ಅಜ್ಜಿ~Ajji|അച്ഛമ്മ~Achamma|ଜେଜେମା~Jejema
MF|नाना~Nana|দাদামশাই / দাদু~Dadamoshai / Dadu|نانا~Nana|ਨਾਨਾ~Nana|आजोबा~Ajoba|નાના~Nana|தாத்தா~Thatha|తాతయ్య~Thathayya|ಅಜ್ಜ~Ajja|അപ്പൂപ്പൻ~Appooppan|ଅଜା~Aja
MM|नानी~Nani|দিদিমা / দিদা~Didima / Dida|نانی~Nani|ਨਾਨੀ~Nani|आजी~Aaji|નાની~Nani|பாட்டி / ஆச்சி~Paatti / Aachi|అమ్మమ్మ~Ammamma|ಅಜ್ಜಿ~Ajji|അമ്മമ്മ~Ammamma|ଆଈ~Aai
FFF|परदादा~Pardada|প্রপিতামহ / বড়বাবা~Propitamoho / Borobaba|پردادا~Pardada|ਪੜਦਾਦਾ~Pardada|पणजोबा~Panjoba|પરદાદા~Pardada|கொள்ளுத் தாத்தா~Kollu Thatha|ముత్తాత~Muthatha|ಮುತ್ತಜ್ಜ~Muttajja|മുതുമുത്തശ്ശൻ~Muthumuthassan|ପଣଜେଜେବାପା~Panajejebapa
FFM|परदादी~Pardadi|প্রপিতামহী / বড়মা~Propitamohi / Boroma|پردادی~Pardadi|ਪੜਦਾਦੀ~Pardadi|पणजी~Panji|પરદાદી~Pardadi|கொள்ளுப் பாட்டி~Kollu Paatti|ముత్తవ్వ~Muthavva|ಮುತ್ತಜ್ಜಿ~Muttajji|മുതുമുത്തശ്ശി~Muthumuthassi|ପଣଜେଜେମା~Panajejema
MMF|परनाना~Parnana|বড় দাদু~Boro Dadu|پرنانا~Parnana|ਪੜਨਾਨਾ~Parnana|पणजोबा~Panjoba|પરનાના~Parnana|கொள்ளுத் தாத்தா~Kollu Thatha|ముత్తాత~Muthatha|ಮುತ್ತಜ್ಜ~Muttajja|മുതുമുത്തശ്ശൻ~Muthumuthassan|ପଣଅଜା~Panaaja
MMM|परनानी~Parnani|বড় দিদা~Boro Dida|پرنانی~Parnani|ਪੜਨਾਨੀ~Parnani|पणजी~Panji|પરનાની~Parnani|கொள்ளுப் பாட்டி~Kollu Paatti|ముత్తవ్వ~Muthavva|ಮುತ್ತಜ್ಜಿ~Muttajji|മുതുമുത്തശ്ശി~Muthumuthassi|ପଣଆଈ~Panaaai
FB+|ताऊ~Tau|জেঠু / জ্যাঠামশাই~Jethu / Jyathamoshai|تایا~Taya|ਤਾਇਆ~Taya|मोठे काका~Mothe Kaka|મોટા બાપુજી / ભાઈજી~Mota Bapuji / Bhaiji|பெரியப்பா~Periyappa|పెద్దనాన్న~Peddananna|ದೊಡ್ಡಪ್ಪ~Doddappa|വല്യച്ഛൻ~Valyachan|ବଡ଼ବାପା~Badabapa
FB-|चाचा~Chacha|কাকা / কাকু~Kaka / Kaku|چچا~Chacha|ਚਾਚਾ~Chacha|काका~Kaka|કાકા~Kaka|சித்தப்பா~Chithappa|బాబాయ్ / చిన్నాన్న~Babai / Chinnanna|ಚಿಕ್ಕಪ್ಪ~Chikkappa|ചെറിയച്ഛൻ~Cheriyachan|ଦାଦା / ଖୁଡ଼ୁତା~Dada / Khuduta
FB+W|ताई~Tai|জেঠিমা / জ্যাঠাইমা~Jethima / Jyathaima|تائی~Tai|ਤਾਈ~Tai|मोठी काकू~Mothi Kaku|મોટી બા / ભાભુ~Moti Ba / Bhabhu|பெரியம்மா~Periyamma|పెద్దమ్మ~Peddamma|ದೊಡ್ಡಮ್ಮ~Doddamma|വല്യമ്മ~Valyamma|ବଡ଼ମା~Badama
FB-W|चाची~Chachi|কাকিমা~Kakima|چچی~Chachi|ਚਾਚੀ~Chachi|काकू~Kaku|કાકી~Kaki|சித்தி~Chithi|పిన్ని~Pinni|ಚಿಕ್ಕಮ್ಮ~Chikkamma|ചെറിയമ്മ~Cheriyamma|ଖୁଡ଼ି~Khudi
FZ|बुआ / फूफी~Bua / Phuphi|পিসি / পিসিমা~Pishi / Pishima|پھوپھی~Phuphi|ਭੂਆ~Bhua|आत्या~Atya|ફોઈ~Foi|அத்தை~Athai|అత్తయ్య / మేనత్త~Athayya / Menatha|ಸೋದರತ್ತೆ~Sodaratte|അപ്പച്ചി~Appachi|ପିଉସୀ~Piusi
FZH|फूफा~Phupha|পিসেমশাই~Pishemoshai|پھوپھا~Phupha|ਫੁੱਫੜ~Phuphar|आत्याचे यजमान / मामा~Atyache Yajman / Mama|ફુવા~Fuva|மாமா~Mama|మామయ్య~Mamayya|ಮಾವ~Maava|അമ്മാവൻ~Ammavan|ପିଉସା~Piusa
MB|मामा~Mama|মামা~Mama|ماموں~Mamun|ਮਾਮਾ~Mama|मामा~Mama|મામા~Mama|தாய்மாமன் / மாமா~Thaimaman / Mama|మేనమామ~Menamama|ಸೋದರಮಾವ~Sodaramaava|അമ്മാവൻ~Ammavan|ମାମୁଁ~Mamun
MBW|मामी~Mami|মামি / মামিমা~Mami / Mamima|ممانی~Mumani|ਮਾਮੀ~Mami|मामी~Mami|મામી~Mami|அத்தை / மாமி~Athai / Mami|అత్తయ్య~Athayya|ಅತ್ತೆ~Atte|അമ്മായി~Ammayi|ମାଇଁ~Mai
MZ|मौसी~Mausi|মাসি / মাসিমা~Mashi / Mashima|خالہ~Khala|ਮਾਸੀ~Maasi|मावशी~Mavshi|માસી~Masi|பெரியம்மா / சித்தி~Periyamma / Chithi|పెద్దమ్మ / పిన్ని~Peddamma / Pinni|ದೊಡ್ಡಮ್ಮ / ಚಿಕ್ಕಮ್ಮ~Doddamma / Chikkamma|വല്യമ്മ / ചെറിയമ്മ~Valyamma / Cheriyamma|ମାଉସୀ~Mausi
MZH|मौसा~Mausa|মেসোমশাই / মেসো~Meshomoshai / Mesho|خالو~Khalu|ਮਾਸੜ~Maasar|काका~Kaka|માસા~Masa|பெரியப்பா / சித்தப்பா~Periyappa / Chithappa|పెద్దనాన్న / బాబాయ్~Peddananna / Babai|ದೊಡ್ಡಪ್ಪ / ಚಿಕ್ಕಪ್ಪ~Doddappa / Chikkappa|വല്യച്ഛൻ / ചെറിയച്ഛൻ~Valyachan / Cheriyachan|ମଉସା~Mausa
SS|पोता~Pota|নাতি~Nati|پوتا~Pota|ਪੋਤਾ~Pota|नातू~Natu|પૌત્ર~Pautra|பேரன்~Peran|మనవడు~Manavadu|ಮೊಮ್ಮಗ~Mommaga|പേരക്കുട്ടി~Perakkutty|ନାତି~Nati
SD|पोती~Poti|নাতনি~Natni|پوتی~Poti|ਪੋਤੀ~Poti|नात~Naat|પૌત્રી~Pautri|பேத்தி~Pethi|మనవరాలు~Manavaralu|ಮೊಮ್ಮಗಳು~Mommagalu|പേരക്കുട്ടി~Perakkutty|ନାତୁଣୀ~Natuni
DS|नाती / धेवता~Naati / Dhevta|নাতি~Nati|نواسہ~Nawasa|ਦੋਹਤਾ~Dohta|नातू~Natu|દોહિત્ર~Dohitra|பேரன்~Peran|మనవడు~Manavadu|ಮೊಮ್ಮಗ~Mommaga|പേരക്കുട്ടി~Perakkutty|ନାତି~Nati
DD|नातिन / धेवती~Naatin / Dhevti|নাতনি~Natni|نواسی~Nawasi|ਦੋਹਤੀ~Dohti|नात~Naat|દોહિત્રી~Dohitri|பேத்தி~Pethi|మనవరాలు~Manavaralu|ಮೊಮ್ಮಗಳು~Mommagalu|പേരക്കുട്ടി~Perakkutty|ନାତୁଣୀ~Natuni
SSS|परपोता~Parpota|পুতি~Puti|پڑپوتا~Parpota|ਪੜਪੋਤਾ~Parpota|पणतू~Pantu|પ્રપૌત્ર~Prapautra|கொள்ளுப் பேரன்~Kollu Peran|మునిమనవడు~Munimanavadu|ಮರಿಮಗ~Marimaga|പ്രപൗത്രൻ~Prapauthran|ପଣନାତି~Pananati
SSD|परपोती~Parpoti|পুতনি~Putni|پڑپوتی~Parpoti|ਪੜਪੋਤੀ~Parpoti|पणती~Panti|પ્રપૌત્રી~Prapautri|கொள்ளுப் பேத்தி~Kollu Pethi|మునిమనవరాలు~Munimanavaralu|ಮರಿಮಗಳು~Marimagalu|പ്രപൗത്രി~Prapauthri|ପଣନାତୁଣୀ~Pananatuni
BS|भतीजा~Bhatija|ভাইপো~Bhaipo|بھتیجا~Bhatija|ਭਤੀਜਾ~Bhatija|पुतण्या~Putanya|ભત્રીજો~Bhatrijo|அண்ணன் / தம்பி மகன்~Annan/Thambi Magan|అన్న / తమ్ముడి కొడుకు~Anna/Thammudi Koduku|ಅಣ್ಣ / ತಮ್ಮನ ಮಗ~Anna/Thammana Maga|സഹോദരപുത്രൻ~Sahodaraputhran|ପୁତୁରା~Putura
BD|भतीजी~Bhatiji|ভাইঝি~Bhaijhi|بھتیجی~Bhatiji|ਭਤੀਜੀ~Bhatiji|पुतणी~Putani|ભત્રીજી~Bhatriji|அண்ணன் / தம்பி மகள்~Annan/Thambi Magal|అన్న / తమ్ముడి కూతురు~Anna/Thammudi Kuthuru|ಅಣ್ಣ / ತಮ್ಮನ ಮಗಳು~Anna/Thammana Magalu|സഹോദരപുത്രി~Sahodaraputhri|ଝିଆରୀ~Jhiari
ZS|भांजा~Bhanja|ভাগ্নে~Bhagne|بھانجا~Bhanja|ਭਾਣਜਾ~Bhanja|भाचा~Bhacha|ભાણેજ~Bhanej|மருமகன்~Marumagan|మేనల్లుడు~Menalludu|ಸೋದರಳಿಯ~Sodaraliya|അനന്തരവൻ / മരുമകൻ~Anantharavan / Marumakan|ଭଣଜା~Bhanaja
ZD|भांजी~Bhanji|ভাগ্নি~Bhagni|بھانجی~Bhanji|ਭਾਣਜੀ~Bhanji|भाची~Bhachi|ભાણી~Bhani|மருமகள்~Marumagal|మేనకోడలు~Menakodalu|ಸೋದರ ಸೊಸೆ~Sodara Sose|അനന്തരവൾ / മരുമകൾ~Anantharaval / Marumakal|ଭାଣିଜୀ~Bhaniji
FBS|चचेरा भाई~Chachera Bhai|খুড়তুতো / জেঠতুতো ভাই~Khurtuto / Jethtuto Bhai|چچازاد بھائی~Chachazad Bhai|ਚਚੇਰਾ ਭਰਾ~Chachera Bhra|चुलत भाऊ~Chulat Bhau|પિતરાઈ ભાઈ~Pitrai Bhai|பங்காளி / சகோதரன்~Pangali / Sagotharan|దాయాది అన్న / తమ్ముడు~Dayadi Anna / Thammudu|ದಾಯಾದಿ ಅಣ್ಣ / ತಮ್ಮ~Dayadi Anna / Thamma|അച്ഛന്റെ സഹോദരപുത്രൻ~Achante Sahodaraputhran|ଦାଦାପୁଅ ଭାଇ~Dadapua Bhai
FBD|चचेरी बहन~Chacheri Behan|খুড়তুতো / জেঠতুতো বোন~Khurtuto / Jethtuto Bon|چچازاد بہن~Chachazad Behan|ਚਚੇਰੀ ਭੈਣ~Chacheri Bhain|चुलत बहीण~Chulat Bahin|પિતરાઈ બહેન~Pitrai Bahen|சகோதரி~Sagothari|దాయాది అక్క / చెల్లి~Dayadi Akka / Chelli|ದಾಯಾದಿ ಅಕ್ಕ / ತಂಗಿ~Dayadi Akka / Thangi|അച്ഛന്റെ സഹോദരപുത്രി~Achante Sahodaraputhri|ଦାଦାଝିଅ ଭଉଣୀ~Dadajhia Bhauni
FZS|फुफेरा भाई~Phuphera Bhai|পিসতুতো ভাই~Pistuto Bhai|پھوپھی زاد بھائی~Phuphizad Bhai|ਫੁਫੇਰਾ ਭਰਾ~Phuphera Bhra|आतेभाऊ~Atebhau|ફોઈનો દીકરો~Foino Dikro|அத்தான் / மச்சான்~Athan / Machan|బావ / బావమరిది~Bava / Bavamaridi|ಭಾವ / ಮೈದುನ~Bhaava / Maiduna|മച്ചുനൻ~Machunan|ପିଉସୀପୁଅ ଭାଇ~Piusipua Bhai
FZD|फुफेरी बहन~Phupheri Behan|পিসতুতো বোন~Pistuto Bon|پھوپھی زاد بہن~Phuphizad Behan|ਫੁਫੇਰੀ ਭੈਣ~Phupheri Bhain|आतेबहीण~Atebahin|ફોઈની દીકરી~Foini Dikri|அத்தங்கா / கொழுந்தியாள்~Athanga / Kozhunthiyal|వదిన / మరదలు~Vadina / Maradalu|ಅತ್ತಿಗೆ / ನಾದಿನಿ~Attige / Nadini|മച്ചുനത്തി~Machunathi|ପିଉସୀଝିଅ ଭଉଣୀ~Piusijhia Bhauni
MBS|ममेरा भाई~Mamera Bhai|মামাতো ভাই~Mamato Bhai|ماموں زاد بھائی~Mamunzad Bhai|ਮਮੇਰਾ ਭਰਾ~Mamera Bhra|मामेभाऊ~Mamebhau|મામાનો દીકરો~Mamano Dikro|அத்தான் / மச்சான்~Athan / Machan|బావ / బావమరిది~Bava / Bavamaridi|ಭಾವ / ಮೈದುನ~Bhaava / Maiduna|മച്ചുനൻ~Machunan|ମାମୁଁପୁଅ ଭାଇ~Mamunpua Bhai
MBD|ममेरी बहन~Mameri Behan|মামাতো বোন~Mamato Bon|ماموں زاد بہن~Mamunzad Behan|ਮਮੇਰੀ ਭੈਣ~Mameri Bhain|मामेबहीण~Mamebahin|મામાની દીકરી~Mamani Dikri|அத்தங்கா / கொழுந்தியாள்~Athanga / Kozhunthiyal|వదిన / మరదలు~Vadina / Maradalu|ಅತ್ತಿಗೆ / ನಾದಿನಿ~Attige / Nadini|മുറപ്പെണ്ണ്~Murappennu|ମାମୁଁଝିଅ ଭଉଣୀ~Mamunjhia Bhauni
MZS|मौसेरा भाई~Mausera Bhai|মাসতুতো ভাই~Mastuto Bhai|خالہ زاد بھائی~Khalazad Bhai|ਮਸੇਰਾ ਭਰਾ~Masera Bhra|मावसभाऊ~Mavasbhau|માસીનો દીકરો~Masino Dikro|சகோதரன்~Sagotharan|అన్న / తమ్ముడు~Anna / Thammudu|ಅಣ್ಣ / ತಮ್ಮ~Anna / Thamma|അമ്മയുടെ സഹോദരീപുത്രൻ~Ammayude Sahodareeputhran|ମାଉସୀପୁଅ ଭାଇ~Mausipua Bhai
MZD|मौसेरी बहन~Mauseri Behan|মাসতুতো বোন~Mastuto Bon|خالہ زاد بہن~Khalazad Behan|ਮਸੇਰੀ ਭੈਣ~Maseri Bhain|मावसबहीण~Mavasbahin|માસીની દીકરી~Masini Dikri|சகோதரி~Sagothari|అక్క / చెల్లి~Akka / Chelli|ಅಕ್ಕ / ತಂಗಿ~Akka / Thangi|അമ്മയുടെ സഹോദരീപുത്രി~Ammayude Sahodareeputhri|ମାଉସୀଝିଅ ଭଉଣୀ~Mausijhia Bhauni
HF|ससुर~Sasur|শ্বশুর~Shoshur|سسر~Susar|ਸਹੁਰਾ~Sohra|सासरे~Sasre|સસરા~Sasra|மாமனார்~Mamanar|మామగారు~Mamagaru|ಮಾವ~Maava|അമ്മായിഅച്ഛൻ~Ammayiachan|ଶ୍ୱଶୁର~Shwashura
HM|सास~Saas|শাশুড়ি~Shashuri|ساس~Saas|ਸੱਸ~Sass|सासू~Sasu|સાસુ~Sasu|மாமியார்~Mamiyar|అత్తగారు~Athagaru|ಅತ್ತೆ~Atte|അമ്മായിഅമ്മ~Ammayiamma|ଶାଶୁ~Shashu
WF|ससुर~Sasur|শ্বশুর~Shoshur|سسر~Susar|ਸਹੁਰਾ~Sohra|सासरे~Sasre|સસરા~Sasra|மாமனார்~Mamanar|మామగారు~Mamagaru|ಮಾವ~Maava|അമ്മായിഅച്ഛൻ~Ammayiachan|ଶ୍ୱଶୁର~Shwashura
WM|सास~Saas|শাশুড়ি~Shashuri|ساس~Saas|ਸੱਸ~Sass|सासू~Sasu|સાસુ~Sasu|மாமியார்~Mamiyar|అత్తగారు~Athagaru|ಅತ್ತೆ~Atte|അമ്മായിഅമ്മ~Ammayiamma|ଶାଶୁ~Shashu
HFF|दादा ससुर~Dada Sasur|দাদাশ্বশুর~Dadashoshur|دادا سسر~Dada Susar|ਦਦੇਸ ਸਹੁਰਾ~Dades Sohra|आजे सासरे~Aje Sasre|દાદાજી સસરા~Dadaji Sasra|கணவரின் தாத்தா~Kanavarin Thatha|భర్త తాతగారు~Bharta Thathagaru|ಅಜ್ಜ ಮಾವ~Ajja Maava|ഭർത്താവിന്റെ മുത്തശ്ശൻ~Bharthavinte Muthassan|ଅଜା ଶ୍ୱଶୁର~Aja Shwashura
HFM|दादी सास~Dadi Saas|দিদিশাশুড়ি~Didishashuri|دادی ساس~Dadi Saas|ਦਦੇਸ ਸੱਸ~Dades Sass|आजे सासू~Aje Sasu|દાદી સાસુ~Dadi Sasu|கணவரின் பாட்டி~Kanavarin Paatti|భర్త నానమ్మ~Bharta Nanamma|ಅಜ್ಜಿ ಅತ್ತೆ~Ajji Atte|ഭർത്താവിന്റെ മുത്തശ്ശി~Bharthavinte Muthassi|ଆଈ ଶାଶୁ~Aai Shashu
WFF|दादा ससुर~Dada Sasur|দাদাশ্বশুর~Dadashoshur|دادا سسر~Dada Susar|ਦਦੇਸ ਸਹੁਰਾ~Dades Sohra|आजे सासरे~Aje Sasre|દાદાજી સસરા~Dadaji Sasra|மனைவியின் தாத்தா~Manaiviyin Thatha|భార్య తాతగారు~Bharya Thathagaru|ಅಜ್ಜ ಮಾವ~Ajja Maava|ഭാര്യയുടെ മുത്തശ്ശൻ~Bharyayude Muthassan|ଅଜା ଶ୍ୱଶୁର~Aja Shwashura
WFM|दादी सास~Dadi Saas|দিদিশাশুড়ি~Didishashuri|دادی ساس~Dadi Saas|ਦਦੇਸ ਸੱਸ~Dades Sass|आजे सासू~Aje Sasu|દાદી સાસુ~Dadi Sasu|மனைவியின் பாட்டி~Manaiviyin Paatti|భార్య నానమ్మ~Bharya Nanamma|ಅಜ್ಜಿ ಅತ್ತೆ~Ajji Atte|ഭാര്യയുടെ മുത്തശ്ശി~Bharyayude Muthassi|ଆଈ ଶାଶୁ~Aai Shashu
HMF|नाना ससुर~Nana Sasur|দাদাশ্বশুর~Dadashoshur|نانا سسر~Nana Susar|ਨਨੇਸ ਸਹੁਰਾ~Nanes Sohra|आजे सासरे~Aje Sasre|નાનાજી સસરા~Nanaji Sasra|கணவரின் தாத்தா~Kanavarin Thatha|భర్త తాతగారు~Bharta Thathagaru|ಅಜ್ಜ ಮಾವ~Ajja Maava|ഭർത്താവിന്റെ അപ്പൂപ്പൻ~Bharthavinte Appooppan|ଅଜା ଶ୍ୱଶୁର~Aja Shwashura
HMM|नानी सास~Nani Saas|দিদিশাশুড়ি~Didishashuri|نانی ساس~Nani Saas|ਨਨੇਸ ਸੱਸ~Nanes Sass|आजे सासू~Aje Sasu|નાની સાસુ~Nani Sasu|கணவரின் பாட்டி~Kanavarin Paatti|భర్త అమ్మమ్మ~Bharta Ammamma|ಅಜ್ಜಿ ಅತ್ತೆ~Ajji Atte|ഭർത്താവിന്റെ അമ്മമ്മ~Bharthavinte Ammamma|ଆଈ ଶାଶୁ~Aai Shashu
WMF|नाना ससुर~Nana Sasur|দাদাশ্বশুর~Dadashoshur|نانا سسر~Nana Susar|ਨਨੇਸ ਸਹੁਰਾ~Nanes Sohra|आजे सासरे~Aje Sasre|નાનાજી સસરા~Nanaji Sasra|மனைவியின் தாத்தா~Manaiviyin Thatha|భార్య తాతగారు~Bharya Thathagaru|ಅಜ್ಜ ಮಾವ~Ajja Maava|ഭാര്യയുടെ അപ്പൂപ്പൻ~Bharyayude Appooppan|ଅଜା ଶ୍ୱଶୁର~Aja Shwashura
WMM|नानी सास~Nani Saas|দিদিশাশুড়ি~Didishashuri|نانی ساس~Nani Saas|ਨਨੇਸ ਸੱਸ~Nanes Sass|आजे सासू~Aje Sasu|નાની સાસુ~Nani Sasu|மனைவியின் பாட்டி~Manaiviyin Paatti|భార్య అమ్మమ్మ~Bharya Ammamma|ಅಜ್ಜಿ ಅತ್ತೆ~Ajji Atte|ഭാര്യയുടെ അമ്മമ്മ~Bharyayude Ammamma|ଆଈ ଶାଶୁ~Aai Shashu
HB+|जेठ~Jeth|ভাসুর~Bhashur|جیٹھ~Jeth|ਜੇਠ~Jeth|मोठे दीर / भावजी~Mothe Deer / Bhavji|જેઠ~Jeth|கொழுந்தனார் (மூத்தவர்)~Kozhunthanar (Moothavar)|బావగారు~Bavagaru|ಭಾವ~Bhaava|ഭർത്താവിന്റെ ചേട്ടൻ~Bharthavinte Chettan|ଦେଢ଼ଶୁର~Dedhashura
HB-|देवर~Devar|দেওর~Deor|دیور~Devar|ਦਿਓਰ~Deor|दीर~Deer|દિયર~Diyar|கொழுந்தன்~Kozhunthan|మరిది~Maridi|ಮೈದುನ~Maiduna|ഭർത്താവിന്റെ അനിയൻ~Bharthavinte Aniyan|ଦିଅର~Diara
HB+W|जेठानी~Jethani|বড় জা~Boro Ja|جیٹھانی~Jethani|ਜਠਾਣੀ~Jathani|मोठी जाऊ~Mothi Jau|જેઠાણી~Jethani|ஓரகத்தி~Oragathi|తోడికోడలు~Thodikodalu|ಓರಗಿತ್ತಿ~Oragitti|നാത്തൂൻ / ചേട്ടത്തി~Nathoon / Chettathi|ବଡ଼ ଯାଆ~Bada Jaa
HB-W|देवरानी~Devrani|ছোট জা~Chhoto Ja|دیورانی~Devrani|ਦਰਾਣੀ~Darani|धाकटी जाऊ~Dhakti Jau|દેરાણી~Derani|ஓரகத்தி~Oragathi|తోడికోడలు~Thodikodalu|ಓರಗಿತ್ತಿ~Oragitti|അനിയത്തി~Aniyathi|ସାନ ଯାଆ~Sana Jaa
HZ|ननद~Nanad|ননদ~Nonod|نند~Nand|ਨਣਦ~Nanad|नणंद~Nanand|નણંદ~Nanand|நாத்தனார்~Nathanar|ఆడపడుచు~Adapaduchu|ನಾದಿನಿ~Nadini|നാത്തൂൻ~Nathoon|ନଣନ୍ଦ~Nananda
HZH|नंदोई~Nandoi|নন্দাই~Nondai|نندوئی~Nandoi|ਨਣਦੋਈਆ~Nandoiya|नंदावा~Nandava|નણદોઈ~Nandoi|நாத்தனார் கணவர்~Nathanar Kanavar|ఆడపడుచు భర్త~Adapaduchu Bharta|ನಾದಿನಿ ಗಂಡ~Nadini Ganda|നാത്തൂന്റെ ഭർത്താവ്~Nathoonte Bharthavu|ନଣନ୍ଦେଇ~Nanandei
WB|साला~Sala|শ্যালক / শালা~Shyalok / Shala|سالا~Sala|ਸਾਲਾ~Sala|मेहुणा~Mehuna|સાળો~Salo|மைத்துனன் / மச்சான்~Maithunan / Machan|బావమరిది~Bavamaridi|ಭಾವಮೈದುನ~Bhaavamaiduna|അളിയൻ~Aliyan|ଶଳା~Shala
WBW|सलहज~Salhaj|শালাজ~Shalaj|سلہج~Salhaj|ਸਾਲੇਹਾਰ~Salehar|मेहुण्याची बायको~Mehunyachi Bayko|સાળાવેલી~Salaveli|மைத்துனி~Maithuni|బావమరిది భార్య~Bavamaridi Bharya|ಭಾವಮೈದುನನ ಹೆಂಡತಿ~Bhaavamaidunana Hendathi|അളിയന്റെ ഭാര്യ~Aliyante Bharya|ଶଳାହେଜ~Shalahej
WZ|साली~Sali|শ্যালিকা / শালি~Shyalika / Shali|سالی~Sali|ਸਾਲੀ~Sali|मेहुणी~Mehuni|સાળી~Sali|கொழுந்தியாள்~Kozhunthiyal|మరదలు~Maradalu|ನಾದಿನಿ~Nadini|ഭാര്യയുടെ സഹോദരി~Bharyayude Sahodari|ଶାଳୀ~Shali
WZH|साढ़ू~Sadhu|ভায়রা ভাই~Bhayra Bhai|ہم زلف~Hamzulf|ਸਾਂਢੂ~Sandhu|साडू~Sadu|સાઢુ~Sadhu|சகலை~Sagalai|తోడల్లుడు~Thodalludu|ಷಡ್ಡಕ~Shaddaka|ചങ്ങാതി / അളിയൻ~Changathi / Aliyan|ସାଢୁ ଭାଇ~Sadhu Bhai
B+W|भाभी~Bhabhi|বৌদি~Boudi|بھابی~Bhabhi|ਭਰਜਾਈ / ਭਾਬੀ~Bharjai / Bhabi|वहिनी~Vahini|ભાભી~Bhabhi|அண்ணி~Anni|వదిన~Vadina|ಅತ್ತಿಗೆ~Attige|ഏട്ടത്തി~Ettathi|ଭାଉଜ~Bhauja
B-W|भाभी / भयहू~Bhabhi / Bhayahu|ভাদ্রবউ~Bhadrobou|بھابی~Bhabhi|ਭਰਜਾਈ~Bharjai|भावजय~Bhavjay|ભાભી~Bhabhi|கொழுந்தியாள்~Kozhunthiyal|మరదలు~Maradalu|ನಾದಿನಿ~Nadini|അനിയന്റെ ഭാര്യ~Aniyante Bharya|ଭାଇବୋହୂ~Bhaibohu
Z+H|जीजा~Jija|জামাইবাবু~Jamaibabu|بہنوئی~Behnoi|ਜੀਜਾ / ਭਣੋਈਆ~Jija / Bhanoiya|भावजी~Bhavji|જીજાજી / બનેવી~Jijaji / Banevi|அத்திம்பேர் / மாமா~Athimber / Mama|బావ~Bava|ಭಾವ~Bhaava|അളിയൻ~Aliyan|ଭିଣୋଇ~Bhinoi
Z-H|बहनोई~Behnoi|ভগ্নিপতি~Bhognipoti|بہنوئی~Behnoi|ਭਣੋਈਆ~Bhanoiya|मेहुणे~Mehune|બનેવી~Banevi|மாப்பிள்ளை~Mappillai|మరిది~Maridi|ಭಾವಮೈದುನ~Bhaavamaiduna|അളിയൻ~Aliyan|ଭିଣୋଇ~Bhinoi
SW|बहू~Bahu|বৌমা / পুত্রবধূ~Bouma / Putrobodhu|بہو~Bahu|ਨੂੰਹ~Nooh|सून~Soon|વહુ~Vahu|மருமகள்~Marumagal|కోడలు~Kodalu|ಸೊಸೆ~Sose|മരുമകൾ~Marumakal|ବୋହୂ~Bohu
DH|दामाद / जमाई~Damad / Jamai|জামাই~Jamai|داماد~Damad|ਜਵਾਈ~Javai|जावई~Javai|જમાઈ~Jamai|மருமகன்~Marumagan|అల్లుడు~Alludu|ಅಳಿಯ~Aliya|മരുമകൻ~Marumakan|ଜ୍ୱାଇଁ~Jwain
FW|सौतेली माँ~Sauteli Maa|সৎমা~Sotma|سوتیلی ماں~Sauteli Maa|ਮਤਰੇਈ ਮਾਂ~Matrei Maa|सावत्र आई~Savatra Aai|સાવકી મા~Savki Maa|மாற்றாந்தாய்~Matranthai|సవతి తల్లి~Savathi Thalli|ಮಲತಾಯಿ~Malathayi|രണ്ടാനമ്മ~Randanamma|ସାବତ ମା~Sabata Maa
MH|सौतेले पिता~Sautele Pita|সৎবাবা~Sotbaba|سوتیلا باپ~Sautela Baap|ਮਤਰੇਆ ਪਿਤਾ~Matrea Pita|सावत्र वडील~Savatra Vadil|સાવકા પિતા~Savka Pita|மாற்றாந்தந்தை~Matranthanthai|సవతి తండ్రి~Savathi Thandri|ಮಲತಂದೆ~Malathande|രണ്ടാനച്ഛൻ~Randanachan|ସାବତ ବାପା~Sabata Bapa
HS|सौतेला बेटा~Sautela Beta|সৎছেলে~Sotchhele|سوتیلا بیٹا~Sautela Beta|ਮਤਰੇਆ ਪੁੱਤਰ~Matrea Puttar|सावत्र मुलगा~Savatra Mulga|સાવકો દીકરો~Savko Dikro|மாற்றான் மகன்~Matran Magan|సవతి కొడుకు~Savathi Koduku|ಮಲಮಗ~Malamaga|രണ്ടാം മകൻ~Randam Makan|ସାବତ ପୁଅ~Sabata Pua
HD|सौतेली बेटी~Sauteli Beti|সৎমেয়ে~Sotmeye|سوتیلی بیٹی~Sauteli Beti|ਮਤਰੇਈ ਧੀ~Matrei Dhee|सावत्र मुलगी~Savatra Mulgi|સાવકી દીકરી~Savki Dikri|மாற்றான் மகள்~Matran Magal|సవతి కూతురు~Savathi Kuthuru|ಮಲಮಗಳು~Malamagalu|രണ്ടാം മകൾ~Randam Makal|ସାବତ ଝିଅ~Sabata Jhia
SWF|समधी~Samdhi|বেয়াই~Beyai|سمدھی~Samdhi|ਕੁੜਮ~Kuram|व्याही~Vyahi|વેવાઈ~Vevai|சம்பந்தி~Sambandhi|వియ్యంకుడు~Viyyankudu|ಬೀಗ~Beega|സംബന്ധി~Sambandhi|ସମୁଧି~Samudhi
SWM|समधन~Samdhan|বেয়ান~Beyan|سمدھن~Samdhan|ਕੁੜਮਣੀ~Kurmani|विहीण~Vihin|વેવાણ~Vevan|சம்பந்தி~Sambandhi|వియ్యపురాలు~Viyyapuralu|ಬೀಗಿತ್ತಿ~Beegitti|സംബന്ധി~Sambandhi|ସମୁଧୁଣୀ~Samudhuni
`;

const TERMS = new Map(
  TABLE.trim()
    .split('\n')
    .map((line) => {
      const [path, ...cells] = line.split('|');
      return [path!, cells] as const;
    }),
);

const bare = (step: string) => step.replace(/[+-]/g, '');

/** Older relatives of a generation share a term, and a cousin is addressed as a sibling. */
function normalise(steps: string[]): string[] {
  const names = steps.map(bare);
  // A parent's cousin is addressed like the parent's own brother or sister.
  if (/^[FM][FM][BZ][SD]/.test(names.join('')))
    return normalise([steps[0]!, names[3] === 'S' ? 'B' : 'Z', ...steps.slice(4)]);
  // A cousin's family is addressed like a brother's or sister's.
  if (steps.length > 3 && /^[FM][BZ][SD]/.test(names.join('')))
    return normalise([names[2] === 'S' ? 'B' : 'Z', ...steps.slice(3)]);
  // Brothers and sisters of grandparents are grandparents too.
  if (names.length === 3 && /^[FM][FM][BZ]$/.test(names.join('')))
    return [steps[0]!, names[2] === 'B' ? 'F' : 'M'];
  // Daughters' sons of sons, and the like, share the great-grandchild term.
  if (/^[SD]{3}$/.test(names.join(''))) return ['S', 'S', names[2]!];
  // Great-grandparents are named by the side they are on.
  if (/^[FM]{3}$/.test(names.join('')))
    return names[0] === 'F' ? ['F', 'F', names[2]!] : ['M', 'M', names[2]!];
  // The same terms serve a daughter's in-laws and a son's, and a partner's children.
  if (/^DH[FM]$/.test(names.join(''))) return ['S', 'W', names[2]!];
  if (/^W[SD]$/.test(names.join(''))) return ['H', names[1]!];
  return steps;
}

/** Looks up a path, trying the exact age order first and then both older and younger. */
function cells(steps: string[]): string[] | null {
  const exact = TERMS.get(steps.join(''));
  if (exact) return exact;
  // Age matters only where the table says so.
  const at = steps.findIndex((step) => /^[BZ][+-]?$/.test(step));
  const loose = (mark: string) =>
    steps.map((step, index) => (index === at ? bare(step) + mark : bare(step))).join('');
  const plain = TERMS.get(loose(''));
  if (plain) return plain;
  if (at >= 0 && /[+-]/.test(steps[at]!)) {
    const matched = TERMS.get(loose(steps[at]!.slice(-1)));
    if (matched) return matched;
  }
  const older = TERMS.get(loose('+'));
  const younger = TERMS.get(loose('-'));
  if (!older || !younger) return older ?? younger ?? null;
  return older.map((cell, index) => {
    const [a, b] = [cell.split('~'), younger[index]!.split('~')];
    return a[0] === b[0] ? cell : `${a[0]} / ${b[0]}~${a[1]} / ${b[1]}`;
  });
}

const read = (cell: string) => {
  const [script, roman] = cell.split('~');
  return `${script} (${roman})`;
};

/** The relation in the chosen language, or null where no common term is known. */
export function kinTerm(language: Language, steps: string[] | undefined): string | null {
  const column = ORDER.indexOf(language as (typeof ORDER)[number]);
  if (column < 0 || !steps?.length) return null;
  const found = cells(normalise(steps))?.[column];
  if (found) return read(found);
  // Otherwise the chain is spelt out: "Father → Brother → Son".
  const chain = steps.map((step) => cells([step])?.[column]?.split('~')[0]);
  return chain.every(Boolean) ? chain.join(' → ') : null;
}
