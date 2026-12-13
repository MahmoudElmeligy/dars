-- 0002_seed_examples.sql — ملفات توضيحية (is_example = 1)
-- مولّد من tools/gen-seed.mjs. كل الأوامر idempotent: إعادة التشغيل مش بتكرر الصفوف.
-- لإخفاء الأمثلة كلها مرة واحدة: UPDATE tutors SET status='hidden' WHERE is_example=1;
-- أو من لوحة الإدارة: زر «إخفاء كل الأمثلة».

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('ahmed-math','أحمد م.','رياضيات','القاهرة','مدينة نصر، مصر الجديدة، العباسية',300,'في البيت','بشرح الرياضيات من أصل الفكرة، وبعدها بنحلّ مع بعض مسائل الكتاب المدرسي وامتحانات السنين اللي فاتت. بتابع الواجب كل حصة، وبعمل امتحان قصير كل أسبوعين عشان نعرف إحنا فين بالظبط.','السبت ٤ – ٩ م · الثلاثاء ٤ – ٩ م · الخميس ٢ – ٧ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'إعدادي' FROM tutors WHERE slug='ahmed-math';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='ahmed-math';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('menna-english','منة ع.','لغة إنجليزية','الجيزة','الدقي، المهندسين، العجوزة',250,'أونلاين','حصص إنجليزي على الإنترنت، بتركيز على القواعد والكتابة والاستماع. ببعت ملخص الحصة وملف تدريبات بعدها، وبصحّح الواجب قبل الحصة اللي بعدها بقصّر على الأخطاء المتكررة.','الأحد ٦ – ١٠ م · الأربعاء ٦ – ١٠ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'إعدادي' FROM tutors WHERE slug='menna-english';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='menna-english';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('youssef-physics','يوسف ح.','فيزياء','الإسكندرية','سموحة، سيدي جابر، العصافرة',350,'في البيت','بشرح الفيزياء بالرسم والتجربة البسيطة قبل القانون، عشان الطالب يفهم ليه القانون شغال. بحلّ معاه مسائل مستوى الامتحان، وبسيب له مسائل إضافية على الجزء اللي بيتلخبط فيه.','السبت ٣ – ٨ م · الاثنين ٣ – ٨ م · الجمعة ١١ ص – ٤ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='youssef-physics';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'جامعي' FROM tutors WHERE slug='youssef-physics';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('sara-chemistry','سارة ف.','كيمياء','المنصورة','المشاية، توريل، طلخا',300,'في البيت','الكيمياء عندي معادلات وخرايط ذهنية مش حفظ. كل حصة بنقفل جزء، وبنعمل مراجعة سريعة على اللي قبله، وبنحلّ أسئلة امتحانات من الدور الأول والتاني.','الأحد ٤ – ٩ م · الثلاثاء ٤ – ٩ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='sara-chemistry';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('karim-code','كريم ط.','برمجة','القاهرة','المعادي، دار السلام، حلوان',400,'في البيت أو أونلاين','أساسيات البرمجة بالبايثون أو الجافاسكريبت، من المتغيرات لحد أول مشروع كامل. الحصة فيها كود بنكتبه سوا، وواجب صغير بيتناقش في أول عشر دقايق من الحصة اللي بعدها.','الاثنين ٧ – ١١ م · الأربعاء ٧ – ١١ م · السبت ١٢ – ٤ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='karim-code';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'جامعي' FROM tutors WHERE slug='karim-code';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('nouran-arabic','نورا س.','لغة عربية','طنطا','أول طنطا، ثاني طنطا، سبرباي',200,'في البيت','قراءة وإملاء ونحو للأطفال، بطريقة هادية ومقسمة على حصص قصيرة. بتابع مع ولي الأمر تقدم القراءة والكتابة بعد كل حصة، وببعت تدريب بسيط للبيت.','السبت ١٠ ص – ٢ م · الخميس ٣ – ٧ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ابتدائي' FROM tutors WHERE slug='nouran-arabic';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'إعدادي' FROM tutors WHERE slug='nouran-arabic';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('mostafa-accounting','مصطفى ع.','محاسبة','القاهرة','وسط البلد، شبرا، الزمالك',350,'في البيت أو أونلاين','محاسبة مالية ومراجعة لطلبة الكليات. بنمشي على المنهج بالترتيب، وبنحلّ مسائل القيود والحسابات الختامية خطوة بخطوة، مع مراجعة قبل كل امتحان.','الأحد ٥ – ١٠ م · الثلاثاء ٥ – ١٠ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'جامعي' FROM tutors WHERE slug='mostafa-accounting';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('hadir-biology','هدير أ.','أحياء','الزقازيق','الزقازيق، بلبيس',280,'أونلاين','أحياء ثانوي أونلاين، برسومات ومقارنات بتخلي الفصول الطويلة أسهل في المراجعة. بحلّ مع الطالب أسئلة اختيار من متعدد بعد كل فصل، وببعت ملخص قبل الامتحان.','الأربعاء ٦ – ١٠ م · الجمعة ٢ – ٦ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='hadir-biology';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('omar-math-univ','عمر ش.','رياضيات','أسيوط','الوليدية، شرق أسيوط',250,'في البيت أو أونلاين','تفاضل وتكامل وجبر خطي لطلبة الجامعة. بشرح بالورقة والقلم مع أمثلة محلولة، وبعدها بنحلّ امتحانات قديمة عشان الطالب يتعوّد على شكل الأسئلة.','السبت ٣ – ٨ م · الاثنين ٣ – ٨ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'جامعي' FROM tutors WHERE slug='omar-math-univ';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('mayada-french','ميادة ر.','فرنساوي','الإسكندرية','العجمي، الدخيلة',300,'في البيت','فرنساوي من أول الحروف للفهم والكتابة، مع تدريب على النطق في كل حصة. بستخدم قطع صغيرة سهلة، وبعدها بنتدرج لمواضيع الامتحان.','الأحد ٤ – ٨ م · الخميس ٤ – ٨ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'إعدادي' FROM tutors WHERE slug='mayada-french';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ثانوي' FROM tutors WHERE slug='mayada-french';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('tarek-science','طارق ن.','علوم','المنيا','المنيا الجديدة، شمال المنيا',200,'في البيت','علوم للمرحلتين الابتدائية والإعدادية، بشرح بسيط وأمثلة من حياة الطالب. بتابع الواجب، وبعمل مراجعة شهرية قصيرة مع ولي الأمر.','السبت ٢ – ٦ م · الثلاثاء ٢ – ٦ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'ابتدائي' FROM tutors WHERE slug='tarek-science';
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'إعدادي' FROM tutors WHERE slug='tarek-science';

INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES ('dina-stats','دينا ك.','إحصاء','الجيزة','فيصل، الهرم',300,'أونلاين','إحصاء واحتمالات لطلبة الكليات، بالتركيز على فهم الاختبارات ومتى تستخدم كل واحد. بشرح على أمثلة بيانات حقيقية، وبعدها بنحلّ مسائل من امتحانات سابقة.','الاثنين ٦ – ١٠ م · الأربعاء ٦ – ١٠ م',NULL,1,'published');
INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,'جامعي' FROM tutors WHERE slug='dina-stats';

