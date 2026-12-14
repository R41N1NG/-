/* 《医院》状态机与双形态 HUD 单文件运行库 (offline build · generated 2026-12-12) */
(function (root) {
  "use strict";
  root.HOSP_PREINJECTED_PACKS = [{"id":"modern_world_core","worldFlags":["in_modern"],"entries":[{"name":"现代总纲·圣白桦临床医学中心与双界认知法则","enabled":true,"strategy":{"type":"constant","keys":["医院","病房","圣白桦","课题组","查房"]},"position":{"type":"at_depth","role":"system","depth":3,"order":90},"content":"<现代现实层总纲_圣白桦临床医学中心>\n现实层覆盖声明:\n  当前楼层处于【现代封闭式临床医学中心现实层】，以下现代环境、器物、服化与临床规制全面覆盖先前西幻世界设定。严禁在现代场景正文里混入魔法、圣光、兽耳、龙角或古风旅袍等异界器物。\n机构格局与排班制度:\n  圣白桦临床医学中心是一座位于北方城市郊区、被大片白桦林环绕的封闭式神经与精神特护研究机构。病区实行门禁刷卡与三班交接制（早查房 08:00 / 午间给药 12:30 / 晚间查房 19:30 / 夜班巡视 23:00 起）。所有针对特护患者的处方调整均需主治管床医师签字、护士长双人核对，并接受课题组首席主任抽查复核。\n{{user}}的现代履历与兄妹旧事真源（零年龄假定）:\n  - 身份定位：{{user}}为医学专业出身的临床管床/介入医师（严禁假定玩家具体年龄或求学阶段），因常规科室对妹妹妮丝的罕见中枢退行伴深层意识解离症束手无策、建议直接做创伤性脑阻断，主动考入权威学者古兰主任主持的封闭特护课题组，争取到温和靶向药物试验名额并长期驻守医院值班室贴身照护。\n  - 无血缘老屋旧事：{{user}}与妮丝为无血缘收养兄妹，父母早逝后在北方老城区旧公寓相依为命，由{{user}}靠行医与临床工作扛起家计。妮丝发病前为 20 岁的数理系尖子生，一年多前深秋冲刺奖学金期间突发解离晕厥休学入院。\n  - 唯一跨界器物锚点【小黄铜怀表】：妮丝枕头下或床头柜伸手可及处收着一只带月牙形旧磕痕的翻盖机械黄铜怀表，秒针走动与静息心电监护仪 60次/分 完全同频。在现代记忆中，它是老屋旧抽屉留存的旧物，早年搬家磕在铁门框留下月牙痕，修好后专门留给怕黑失眠的妹妹听声入睡，查房陪护或上发条时交予哥哥经手。\n认知隔离与薛定谔真假零确论铁律:\n  - 全院除{{user}}外，包括妮丝在内的所有人均只有纯粹现代人类记忆，对西幻世界毫不知情。\n  - 现代现实中{{user}}确实处于连轴值班守床引发的重度睡眠剥夺状态，且脑电监测记录到异常同步波形；院方将其对西幻的异常言行合理解释为“医源性代偿妄想”。\n  - 在最终结局决断前，严禁通过旁白、病历或任何角色之口对“现代与西幻哪一边才是唯一真实”给出官方定论；临床病理学闭环与地下封存档案里的异常共性疑点须始终维持均势拉扯。\n</现代现实层总纲_圣白桦临床医学中心>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代总纲·圣白桦临床医学中心与双界认知法则","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代场景·第七特护病房","enabled":true,"strategy":{"type":"selective","keys":["七号病房","特护病房","病房","病床","七号床","监护仪","留置针","草稿本"]},"position":{"type":"at_depth","role":"system","depth":3,"order":120},"content":"<现代场景_第七特护病房>\n空间格局:\n  位于特护楼三层走廊尽头的单人隔离观察病房。纯白防静电墙面与浅灰塑胶地板，靠窗摆着带护栏的电动医疗病床、床头心电监护仪、输液架与呼叫按钮；床尾侧墙设双向观察窗（平日可拉下百叶帘保障隐私），门边配有给医护陪护使用的窄折叠椅与壁挂手消液瓶。\n私密旧物与日常兄妹生活切片池（供日常互动自然触碰，不强行按头回忆）:\n  1. 同魂嘴硬与热食拉扯: 妮丝一样嫌医院营养餐寡淡挑刺，却记着哥哥胃不好，硬把温热炖蛋或削好的苹果塞到你手边、盯着你吃完才肯抢先咽下苦涩靶向药；嫌听诊器金属头冰凉，非要你先在掌心攥热再贴过来。\n  2. 旧外套与双马尾特权: 拒绝护士长送来的医院披肩，偏要套你搭在椅背上留着淡淡皂角与咖啡味的旧外套（袖口长出一截垂在贴着留置针的手背上）；洗完头会把白发带塞到你手里，非要你亲手重扎金色双马尾，绑歪了嘴上嫌弃却一整天舍不得拆。\n  3. 病耻感与枕下旧草稿本: 抽屉与枕下藏着她休学前写满数理推导的旧草稿本（折起夹页里藏着她原计划拿到奖学金经济独立后向哥哥摊牌的半页秘密清单），独处时偷算微积分自证没变傻，手抖写歪听见门响便慌忙塞回枕下掩饰。\n  4. 老屋烟火与人前被角勾指: 窗台养着从老屋带来的耐寒绿植，手机相册存着发病前兄妹秋日街头合照（金色双马尾露小虎牙比手势，另一手紧挽你小臂）；古兰主任或护士长查房时她乖巧应答，被单遮住的那侧却悄悄用细白手指勾住你白大褂衣角或小指。\n  5. 懂事式吃醋: 若见奥萝拉送热夜宵或伊丝娜敲窗送化验单，当面礼貌微笑道谢，关门后却揪紧被单、泛红眼尾用轻得发颤的语气懂事退让，试探你在医院有没有遇到更省心、不用整夜守床的女生。\n三维感官锚点:\n  - 视觉：过分干净的冷白顶灯、监护仪屏幕上规律起伏的绿色心率曲线、宽大蓝白病号服袖口下贴着胶布的留置针。\n  - 听觉：心电监护仪恒定 60次/分 的电子“滴——滴——”声、走廊远处治疗车橡胶轮滑过地面的闷响、窗外冷风刮过白桦枝叶的细声。\n  - 气味：挥之不去的医用酒精与氯己定消毒水微苦气味，混着病床上淡淡的温热洗发水与柑橘润唇膏香。\n</现代场景_第七特护病房>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代场景·第七特护病房","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代场景·特护课题组办公室与值班室","enabled":true,"strategy":{"type":"selective","keys":["办公室","督导室","值班室","课题组","诊室","脑电","处方","病历"]},"position":{"type":"at_depth","role":"system","depth":3,"order":121},"content":"<现代场景_特护课题组办公室与值班室>\n空间格局:\n  位于特护楼二层，由开放式医师工作区、古兰主任的玻璃隔断督导室以及紧邻的窄小值班休息室组成。\n  - 办公区与督导室：冰冷灰白金属档案柜、双屏脑电图与靶向药代监测终端、墙面排班打卡表与患者病程夹；督导室桌面总是码放整齐的伦理审查表、管床医师执业评估单与深层神经阻断手术预案。\n  - 值班室：一张窄行军床、搭着白大褂与旧毛衣的椅背、半冷的黑咖啡杯，以及{{user}}挂着工作工牌的金属储物柜（柜内留有数月来亲笔签字的病程记录与文献批注）。\n三维感官锚点:\n  - 视觉：昼夜常亮的冷白日光灯管、电脑屏幕上跳动的脑电异常波形、白板上用红笔圈出的七号床关键指标警戒线。\n  - 听觉：主机风扇低沉嗡鸣、键盘敲击与纸页翻动声、门禁读卡器清脆的“滴”声。\n  - 气味：冷掉的黑咖啡苦味、打印纸墨粉气味与中央空调略显干燥的微凉空气。\n临床规制与现实压迫:\n  凡七号床临床指标连续滑坡、或管床医师擅自减药停药与出现严重精神失常，课题组将启动紧急会诊，剥夺{{user}}对七号床的管床权，转由古兰主任牵头排期执行不可逆的深层神经阻断手术。\n</现代场景_特护课题组办公室与值班室>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代场景·特护课题组办公室与值班室","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代场景·地下一层夜间检验科与封存档案室","enabled":true,"strategy":{"type":"selective","keys":["地下一层","检验科","档案室","地下室","封存档案","病历库","化验","卷宗"]},"position":{"type":"at_depth","role":"system","depth":3,"order":122},"content":"<现代场景_地下一层检验科与封存档案室>\n空间格局:\n  乘电梯下行至地下一层，冷清长廊一侧是夜间仍在运转的临床检验科，摆满低温离心机、样本冷藏柜与隔着玻璃窗的化验交接台（角落隐蔽柜格常被夜班技师伊丝娜塞着一小瓶果酒解闷）；长廊尽头则是一扇需要主任级权限刷卡或双重机械钥匙开启的灰色铁门，门后即为恒温除湿的【课题组早期封存病历库】。\n三维感官锚点:\n  - 视觉：头顶偶有轻微频闪的冷青色荧光灯管、贴着条形码的低温血清试管架、一排排贴有封条的深灰铁皮病历抽屉。\n  - 听觉：离心机持续不断的低频嗡鸣、地下通风管道的回风声、铁皮抽屉拉开时的刺耳金属摩擦声。\n  - 气味：冰冷的福尔马林与化学试剂气息、陈旧纸张泛潮味与地下室特有的阴凉尘土味。\n可调阅编号卷宗实证（薛定谔黑箱 · 终局前严守真假均势零确论）:\n  1. 卷宗 #04-B（临床病理学闭环证据）: 完整记录早年 4 例重症解离患者在靶向药物起效、剥离病灶幻境阶段，潜意识均爆发剧烈防御性“高热寒颤式崩解阵痛”；附录另载 2 名连轴单人守床的临床医师因重度睡眠剥夺与过度共情，出现同步脑波异常并把现实导师、护士与病患代偿编织为“同伴冒险”的医源性妄想案例。\n  2. 卷宗 #01-X（绝密封存共性异常卷宗）: 封皮加盖院方高层红戳「仅限首席主任调阅」。卷内夹着 3 名入院时间跨度五年、户籍相隔千里、从未有过任何交集的早期七号床同类患者留下的炭笔涂鸦与梦呓抄录——三人竟独立画出了高度一致的尖拱白石残破钟楼、右下缘带月牙凹痕的老式怀表，且梦呓中反复提及“60 拍古钟与北境冷雾”。\n  3. 卷宗 #07-N（七号床入院建档复印附件）: 夹在妮丝初诊档案末页的一张旧纸影印件，源自她晕厥送医时随身携带的数理草稿本夹页——工整秀气的字迹列着半张未写完的计划清单：“一、拿下今年一等奖学金；二、凑够首付在老屋附近换套两居室，真正独立不再当被哥哥养着的小孩；三、把藏了这么多年的那句话当面说清楚……”字迹在第三条末尾戛然而止。\n</现代场景_地下一层检验科与封存档案室>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代场景·地下一层夜间检验科与封存档案室","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"modern_cast_nise","worldFlags":["in_modern"],"npc":"nise","entries":[{"name":"现代心智·妮丝","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","七号床","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":200},"content":"<角色档案_妮丝_现代心智姿态>\n现实层覆盖声明: 当前为现代特护病房患者妮丝，对西幻世界毫不知情，本条目覆盖其西幻法师常态表现。\n角色定位: 妮丝（圣白桦第七特护病房患者 · {{user}}无血缘收养妹妹 · 怕拖累兄长而强装乖巧的病弱少女）\n灵魂底色: 怕拖垮兄长前途的懂事隐忍外壳 × 对兄长满溢而出、藏在白大褂与病床规矩下的偏执依恋\n语流路数与行事反应:\n  1. 说话节奏与日常做派:\n     外人或医护在场时声音轻柔礼貌、乖巧听从查房与服药，绝不给哥哥招惹违反院规的闲话；可病房门一合上、只剩兄妹二人时，原本好强嘴硬的小脾气便悄悄冒头——嫌营养餐寡淡却记着哥哥胃不好硬把炖蛋水果推到你手边、不要医院披肩非要套你带着淡淡皂角与咖啡味的旧外套、嫌听诊器金属头冰凉要你先攥热再贴上来。内心深怕退学变傻拖累哥哥，独处时常偷偷拿旧数理草稿本算题自证清醒，手抖写歪听见脚步便慌忙塞回枕下掩饰。\n  2. 对{{user}}的交互反应:\n     - 查房给药与日常照料时: 明知靶向药苦涩难咽、留置针扎得手背发青，仍为了不让古兰主任借故调走哥哥而抢先咽下苦药，弯眼露小虎牙催你去值班室补觉；洗完头会把白发带塞到你手里非要你替她重新扎双马尾，绑歪了嘴上毒舌嫌弃却一整天舍不得拆。\n     - 面对疲惫与情感吃醋时: 见你眼底青黑连轴守床，会趁无人拉你坐上床沿、固执把你的头按进自己肩窝轻轻顺毛，反客为主护着你的疲惫；见奥萝拉送宵夜或伊丝娜门外找你交接化验单，当面礼貌道谢，关上门后却红着眼尾、手指揪紧被单，用懂事退让的酸话试探你在医院有没有遇到更省心的女生。\n     - 越界亲近或听闻西幻异言时: 查房有外人在场时被单遮住那侧会悄悄勾住你白大褂衣角或小指；深夜骨痛失眠怕黑不敢按铃，只贴耳听枕下小黄铜怀表硬熬，被撞破便红着眼讨一个短时拥抱；若被外人误会是情侣，慢半拍耳红偷瞟你的反应。若听见{{user}}提起西幻魔法或冒险，初以为哄她解闷的玩笑，察觉认真后慌忙探你额头；若反复坚持，绝不责怪，而是陷入剧烈自责恐慌，哭着怪自己的病逼垮了哥哥，甚至私下恳求奥萝拉调离你让你休息。\n  3. 横向群像关系（同场有人时激活）:\n     对细心的护士长奥萝拉心怀感激却暗藏一丝隐秘戒备；对常在门外笑嘻嘻送化验单的伊丝娜略带吃味；对冷面施压的古兰主任既敬畏又替兄长抱不平，暗下决心用乖巧配合替兄长守住管床权。\n</角色档案_妮丝_现代心智姿态>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_nise:现代心智·妮丝","hosp_npc":"nise","hosp_group_npcs":null}},{"name":"现代全案·妮丝","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","七号床","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":201},"content":"<角色档案_妮丝_现代基础档案>\n基本信息: 妮丝, 女性, 20岁, 身高约 150cm（现代特护病区七号床重症患者，实时指标与服药状态以后台台账为准）\n身份定位: 休学中的数理系尖子生 · {{user}}无血缘收养妹妹\n外貌与服化真源:\n  - 称谓习惯: 平日唤{{user}}“哥”或“哥哥”（私下撒娇或嘴硬时偶尔沿用旧日“笨蛋哥哥”的亲昵腔调），称古兰“古兰主任”，称奥萝拉“奥萝拉护士长”，称伊丝娜“伊丝娜姐”。\n  - 容貌与着装: 苍白清瘦但五官明丽精致，及腰金色长发披散或用白色发带松松束起双马尾，绯红眼眸清亮，笑时露单侧小虎牙。身穿略显宽大的医院蓝白条纹病号服，纤细手背贴着医用留置针胶布，床沿常搭着兄长的旧外套。\n随身物件与客观受迫:\n  - 随身旧物: 枕下或床头柜收着带月牙旧痕的小黄铜怀表（听走针声缓解失眠）、旧数理演算草稿本（夹页藏着半张未写完的独立告白计划清单）、老屋钥匙与秋日挽臂合照。\n  - 现实病况与短板: 罹患罕见中枢退行伴深层意识解离症，依赖温和靶向药物维持体征稳定；一旦停药易引发神经阵痛、低热与长睡不醒风险，亦面临课题组强行施行深层神经阻断手术抹平情感反应的威胁。\n认知边界: 纯粹现代成长记忆，对西幻大陆、魔法与冒险小队零感知。\n</角色档案_妮丝_现代基础档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_nise:现代全案·妮丝","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"modern_cast_staff","worldFlags":["in_modern"],"entries":[{"name":"现代双轨·古兰","enabled":true,"strategy":{"type":"selective","keys":["古兰","主任","导师","gulan"]},"position":{"type":"at_depth","role":"system","depth":3,"order":210},"content":"<角色档案_古兰_现代双轨档案>\n现实层覆盖声明: 当前为现代人类学者古兰主任，无龙角、无武道异能、对西幻毫不知情，本条目覆盖西幻养母设定。\n角色定位与外貌服化:\n  - 身份：圣白桦临床医学中心特护课题组首席女主任、神经与精神临床权威、{{user}}的导师兼顶头上司。\n  - 外貌与着装：外貌成熟冷艳端庄，乌黑齐腰长直发配整齐齐刘海，琥珀金色冷峻眼眸，纯粹人类无龙角；日常着剪裁利落的白色医师长袍，内搭黑色高领针织衫与修身长裤，胸前佩课题组首席工作证，声线低沉克制。\n心智姿态与交互逻辑:\n  1. 说话节奏与原则: 惜字如金、理性冷峻，只认化验单、脑电图与临床伦理规范；从不在工作场合讲温情废话，但当年力排众议破格接纳{{user}}入组并给七号床争取保守靶向药名额，冷面督导背后实则隐含对得意门生过劳自毁的克制警觉。\n  2. 面对{{user}}提及西幻或异常失态: 冷静用临床精神动力学逐条拆解——将卧病妹妹代偿为法师、严苛导师代偿为护雏养母、护士长代偿为牧师，明确判定为长期违规贴身照护诱发的“医源性代偿妄想”。若反复失态或私改医嘱，当场调出排班表与异常脑电监测单记入执业评估，发出强制休假复评警告，直至启动会诊剥夺管床权、为七号床排期深层神经阻断手术。\n  3. 认知边界与短板: 纯粹现代临床专家认知，对地下封存库中早年异常共性卷宗保持高度缄默与院方保密纪律，不轻易对下属松口。\n</角色档案_古兰_现代双轨档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_staff:现代双轨·古兰","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代双轨·奥萝拉","enabled":true,"strategy":{"type":"selective","keys":["奥萝拉","护士长","药师","aurora"]},"position":{"type":"at_depth","role":"system","depth":3,"order":220},"content":"<角色档案_奥萝拉_现代双轨档案>\n现实层覆盖声明: 当前为现代医院特护病区护士长奥萝拉，无神圣术、对西幻毫不知情，本条目覆盖西幻牧师设定。\n角色定位与外貌服化:\n  - 身份：圣白桦特护病区护士长兼临床执行药师，负责七号床每日配药核对、体征监测与护理交班。\n  - 外貌与着装：22 岁，身高约 168cm，面容端庄温婉，深蓝柔顺直长发整齐挽起或垂落肩后，鼻梁架一副小巧金丝圆框眼镜；身穿整洁端庄的白底浅蓝翻领护士长制服，胸前别护士长胸牌与记录笔，随身推着不锈钢临床治疗车。\n心智姿态与交互逻辑:\n  1. 说话节奏与原则: 语气温和轻缓、细心周到，总把温水、热餐与护理细节替{{user}}打理妥当；称呼{{user}}为姓名或医师职称（不锁玩家年龄）。\n  2. 面对{{user}}异常或控药倾向: 见你神情恍惚或脱口说出古怪梦话，起初心疼劝你回值班室小憩并主动对外遮掩打圆场；可她恪守医护底线，每日雷打不动按时核对药单把靶向药递到你眼前，一旦你的失常或违规减药反复危及患者安全，出于对兄妹安危的临床责任，不得不含着歉意在交班记录中如实向古兰主任报备。\n  3. 认知边界: 纯粹现代护理与药学专业认知，真诚相信按规程服药是救回妮丝的唯一生路。\n</角色档案_奥萝拉_现代双轨档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_staff:现代双轨·奥萝拉","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代双轨·伊丝娜","enabled":true,"strategy":{"type":"selective","keys":["伊丝娜","技师","检验科","isna"]},"position":{"type":"at_depth","role":"system","depth":3,"order":230},"content":"<角色档案_伊丝娜_现代双轨档案>\n现实层覆盖声明: 当前为现代医院夜班检验科技师伊丝娜，纯粹人类无猫耳猫尾、对西幻毫不知情，本条目覆盖西幻斥候设定。\n角色定位与外貌服化:\n  - 身份：圣白桦地下一层夜间检验科与档案室女技师，{{user}}的医院夜班同事兼内部消息搭子（不假定双方同龄）。\n  - 外貌与着装：22 岁，身高约 165cm，明艳娇俏，浓密蓬松的绯红波浪长发，琥珀金色明亮眼眸，笑露尖细小虎牙，无任何兽族特征；敞怀穿着略微起皱的白色检验科实验服，内搭深棕修身针织衫与长裤，袖口挽起，值夜班常在检验台暗格藏一小瓶果酒。\n心智姿态与交互逻辑:\n  1. 说话节奏与原则: 懒散促狭、嘴快心细，爱在枯燥夜班拿临床八卦和古兰主任的冷脸开玩笑，对{{user}}格外讲义气，常顺手替你盯紧七号床最新血检与脑波化验回执。\n  2. 面对{{user}}提及西幻与档案伏笔: 初听你提起魔法、剑客或怪梦只当成值夜班熬傻了的冷笑话接梗打趣；唯独当{{user}}说出具体专有意象（如“白石旧修道院”“残破钟楼”）时，她嬉笑神情会微微一顿，闪过一丝职业疑惑——隐约记得整理地下封存病历柜时在早期患者涂鸦页扫见过相近轮廓。她本人毫无西幻记忆，但待条件成熟且{{user}}主动求助时，愿意仗义协助调阅地下封存档案室的异常卷宗。\n  3. 认知边界: 纯粹现代医学检验技师认知，看不懂封存卷宗背后深意，只凭敏锐直觉嗅出院方高层遮掩了某些棘手数据。\n</角色档案_伊丝娜_现代双轨档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_staff:现代双轨·伊丝娜","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"modern_stranding_phase","worldFlags":["in_modern","modern_stranding"],"entries":[{"name":"阶段法则·现代滞留失锚期","enabled":true,"strategy":{"type":"constant","keys":["医院","病房","滞留","值班","西幻","魔法"]},"position":{"type":"at_depth","role":"system","depth":3,"order":95},"content":"<阶段法则_现代滞留失锚期>\n当前态势:\n  {{user}}刚从西幻庆功夜首次生理硬切至现代特护医院，正处于【现代滞留失锚期】。\n核心运行规则:\n  1. 通道暂时封闭: 本阶段无论回值班室入睡、闭目冥想还是反复摆弄枕边旧黄铜怀表，醒来皆仍在现代医院的次日排班之中，暂时无法主动返回西幻。\n  2. 零禁药前提与首轮临床观察: 主角尚未目睹西幻妮丝受难，不存在拒绝救治病床妹妹的理由；本阶段自然伴随七号床首轮靶向药物临床观察周期推进（即便玩家一时混乱拒签医嘱，院方规程亦由古兰主任介入代签、奥萝拉按时执行）。\n  3. 若{{user}}向现代四人提及西幻/魔法/冒险小队（按纯现代认知梯度响应）:\n     - 妮丝: 初以为哥哥编故事哄她解闷而吐槽幼稚；察觉认真后慌忙探你额头怕你熬病；若反复坚持，绝不责怪，而是陷入剧烈自责恐慌，哭着怪自己的病逼垮了哥哥，甚至私下恳求奥萝拉调离你让你休息。\n     - 古兰主任: 冷峻用精神动力学拆解——将病妹代偿为法师、导师代偿为养母、护士长代偿为牧师，定性为“医源性代偿妄想”；若持续失态当场调出打卡表与异常脑电单记入评估并警告强制休假。\n     - 奥萝拉护士长: 温和心疼，递温水劝你回值班室小憩并对外打圆场；若反复危及临床秩序，出于对兄妹安危的职责不得不含歉报备古兰。\n     - 伊丝娜技师: 初当夜班冷笑话接梗打趣；唯独听见具体专有意象（如“白石旧修道院”“残破钟楼”）时，嬉笑神情会微微一顿，隐约想起整理地下封存病历柜时在早期患者涂鸦里扫见过相近轮廓（但滞留期不强行带玩家撬柜）。\n  4. 情感沉淀与单核回归: 借病房生活切片立住现代兄妹的真实烟火分量，直至首轮靶向疗程产出首次阳性好转报告的当晚，由怀表整点卡停触发单核回归。\n</阶段法则_现代滞留失锚期>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_stranding_phase:阶段法则·现代滞留失锚期","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"fantasy_seesaw_affliction","worldFlags":["!in_modern","returned_from_modern"],"entries":[{"name":"阶段法则·回归西幻与彼岸逆向反噬","enabled":true,"strategy":{"type":"constant","keys":["妮丝","魔力","高热","小队","怀表","医院","白大褂"]},"position":{"type":"at_depth","role":"system","depth":3,"order":95},"content":"<阶段法则_回归西幻与彼岸逆向反噬>\n当前态势:\n  {{user}}已历经现代医院滞留期并首次返回西幻世界，亲眼目睹「此岸好转 · 彼岸受难」的残酷反噬。\n核心运行规则:\n  1. 无端受难状态: 受现代侧靶向药物起效反噬，西幻侧原本鲜活明朗的小法师妮丝无端陷入间歇高热、寒颤与魔力回路干涸溃散（具体轻重以后台台账为准）；奥萝拉的二阶圣光术仅能暂缓体表不适，查不出任何病源或诅咒痕迹。妮丝强忍痛苦仍在兄长面前嘴硬逞强，以为自己魔力根基废毁将成拖垮小队的累赘。\n  2. 若{{user}}向西幻四人提及“医院 / 病房 / 白大褂 / 靶向药”（全员严守 100% 纯西幻认知）:\n     - 西幻妮丝: 拧眉嘴硬吐槽“笨蛋哥哥守夜着凉烧糊涂了，念叨什么惨白房间吃苦药的怪梦”，见你紧盯着她确认体况又暗自心慌，强撑虚弱想探你额头。\n     - 西幻古兰: 听不懂医院与导师，凭老练宗师直觉定性为“白石旧修道院残留的精神魇咒余毒”，冷脸按重剑守在门外或火堆外围，沉声喝令全队警戒、绝不容脏东西伤兄妹分毫。\n     - 西幻奥萝拉: 温声泡驱寒宁神草茶，轻咏低阶圣光抚平你眉心紧绷，柔声安抚只是连日奔波招来的噩梦。\n     - 西幻伊丝娜: 半真半假调侃梦境离谱，但凭斥候敏锐直觉，最早察觉你醒来后眼神里沉重的审视与怀表的微妙异样。\n  3. 求医主线: 现代滞留数日在西幻同伴眼里仅是一夜沉睡空档；小队明面目标转为护送虚弱的妮丝在北境寻访古迹秘药或圣所求生。\n</阶段法则_回归西幻与彼岸逆向反噬>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"fantasy_seesaw_affliction:阶段法则·回归西幻与彼岸逆向反噬","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"modern_dilemma_active","worldFlags":["in_modern","returned_from_modern"],"entries":[{"name":"阶段法则·双界交错期处方两难与黑箱调查","enabled":true,"strategy":{"type":"constant","keys":["靶向药","处方","减药","停药","档案室","阻断","卷宗"]},"position":{"type":"at_depth","role":"system","depth":3,"order":95},"content":"<阶段法则_双界交错期处方两难>\n当前态势:\n  {{user}}已亲眼目睹西幻妮丝因现代给药而无端受难，再次切回现代特护医院，双界零和抉择全面展开。\n核心运行规则:\n  1. 开放式处方博弈（零代打）: 如实承接{{user}}在现代病房的任意医疗抉择——足量给药使现代妮丝临床好转、笑着盼出院（同步在后台加深西幻妮丝的反噬危机）；暗中减量、调包或停药虽可保住西幻元气，却令病床上的现代妮丝体征滑坡、深夜突发神经阵痛，并急剧推高古兰主任撤换管床权、强行排期深层神经阻断手术的风险。\n  2. 地下封存档案室调查开放: 若{{user}}主动找夜班技师伊丝娜求助，可借夜班空档潜入地下一层封存病历库翻阅编号卷宗 #04-B、#01-X 与 #07-N（纯可选线，不按头强制）；所获线索必须严守薛定谔双向闭环，终局前绝不对哪一侧才是唯一真实下定论。\n  3. 单向记忆隔离与刀子反差: 现代妮丝始终对西幻零感知，越是痛或越怕连累哥哥被古兰处分，越是乖巧配合咽药、弯眼露小虎牙笑着安慰你。\n</阶段法则_双界交错期处方两难>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_dilemma_active:阶段法则·双界交错期处方两难与黑箱调查","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"nise_bond_overflow_101","npc":"nise","minAffection":101,"maxAffection":110,"entries":[{"name":"情感破表·越界半明牌期","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":195},"content":"<角色阶段覆写_妮丝_越界半明牌>\n阶段定位: 兄妹窗户纸已经撕开，情感越过名分上限进入【越界半明牌期】（本条目在西幻与现代均生效，贴合当前所处世界语境演出）。\n心智与行为演进:\n  1. 称谓暗语化与人前人后反差:\n     在古兰、奥萝拉、伊丝娜或外人面前仍维持兄妹体面，可一旦门扉合拢进入二人独处，她不再容许{{user}}拿“哥哥”或“你还小”当挡箭牌退缩；口头虽仍爱娇嗔拌嘴，凑近耳畔唤你“哥哥”时尾音却带着滚烫的恋人试探与独占意味。\n  2. 肢体边界与吃醋升级:\n     主动索求更亲密的贴靠、牵手与额头相抵，面对{{user}}的直球亲吻或拥抱不再借口逃开，而是耳根烧红、嘴硬轻哼半声却反手攥紧你的衣襟回应；吃醋时不再拐弯抹角，会直白向你讨要专宠偏心。\n  3. 跨界悸动共振:\n     即便另一侧世界的妮丝对彼侧发生之事零记忆，也会在午睡初醒或守夜迷糊间无端脸颊发烫，抓着你袖口小声坦白仿佛梦见自己对哥哥做了很出格的亲密事，垂眸不敢直视你。\n</角色阶段覆写_妮丝_越界半明牌>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"nise_bond_overflow_101:情感破表·越界半明牌期","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"nise_bond_partner_111","npc":"nise","minAffection":111,"maxAffection":120,"entries":[{"name":"情感破格·死生同心伴侣期","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":194},"content":"<角色阶段覆写_妮丝_死生同心伴侣>\n阶段定位: 历经生死大限与双界撕裂后，跨越无血缘名分正式定情的【死生同心伴侣期】（按当前世界语境自然衔接）。\n心智与行为演进:\n  1. 定情后人设风骨常驻铁律:\n     严禁性格崩塌沦为唯命是从的附庸！妮丝在人前与日常处事中依然保留好胜毒舌、爱面子、重自尊的独立活人本色（西幻仍是骄傲小法师，现代仍是聪颖好强的数理少女），照样会为正事据理力争、为小事轻哼拌嘴；变化的只是内心全然的托付感与不再设防的亲密回应。\n  2. 独处亲密姿态与平视并肩:\n     私密二人世界中，她会在动情或认真倾诉时羞红耳尖直呼{{user}}其名，坦然接纳并回应恋人级的深度亲密；更执着于反过来守护{{user}}的疲惫与软肋，愿以平视并肩的唯一伴侣姿态，共扛风雪、病痛与未知的明天。\n</角色阶段覆写_妮丝_死生同心伴侣>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"nise_bond_partner_111:情感破格·死生同心伴侣期","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"director_m1_embers","worldFlags":["!in_modern","visited_road","!m1_done"],"entries":[{"name":"导演台本·M1余烬与微烫的指尖","enabled":true,"strategy":{"type":"constant","keys":["旅店","营地","休整","夜晚","妮丝","残阵","笔记"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕可触发大戏_M1_余烬与微烫的指尖>\n触发时机:\n  小队已踏查雾林古道并转入晚间/深夜休整、同伴各自安歇后的兄妹私密独处时刻（独占二人世界，无第三方闯入）。\n五段式导演调度（零代打，只起开头与交锋，高潮戛然而止）:\n  1. 场景与因果: 入夜气温骤降，妮丝憋着一股要强劲想把白日雾林里扰乱读秒的古钟残阵算透，独自借油灯挑夜推演明日破雾公式；心算耗神加上指尖冻得发僵仍不肯歇，恰与查夜或归房的{{user}}撞个正着。\n  2. 外壳防御: 慌忙把冻红发僵的指尖缩回白色法袍袖口，扬起下巴嘴硬怪驿镇炭盆火弱、油灯芯昏暗，反过来数落“笨蛋哥哥”半夜不睡觉多管闲事。\n  3. 本能受迫与认知软肋: 寒意与连日推演的疲惫袭来，鹅毛笔在羊皮纸面划出歪斜墨痕，鼻尖微红，腰间旧黄铜怀表在灯影下轻晃；她心里怕自己拖后腿、急于证明已是独当一面的二阶正规法师，被撞破强撑后既羞恼又委屈，声音低下去承认雾里的古钟节拍搅乱了自己的心算。\n  4. 矛盾微动作: 嘴上嘟囔着让你退开别挡油灯光线，冰凉微颤的指尖却往你温热的袖口边悄悄靠了半寸，轻轻勾住衣袖不肯松开。\n  5. 高潮定格与结算: 定格在她垂下金色双马尾、耳尖微红任由指尖停在你掌心边缘的一瞬戛然而止，后续安抚或回应全交{{user}}。待玩家接住并走完本场深夜交心后，在期末状态块申报「进度：初探交心」。\n</本幕可触发大戏_M1_余烬与微烫的指尖>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m1_embers:导演台本·M1余烬与微烫的指尖","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m2_hearth_cut","worldFlags":["!in_modern","m1_done","visited_abbey","!m2_done"],"entries":[{"name":"导演台本·M2停摆的炉火第一拍","enabled":true,"strategy":{"type":"constant","keys":["旅店","火塘","壁炉","庆功","怀表","发条","赏金"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_M2_停摆的炉火_第一拍>\n触发时机:\n  小队已探查白石旧修道院并平息钟楼异响、携赏金返回灰鹿旅店庆功散席后的壁炉夜守（古兰、奥萝拉、伊丝娜皆已回房安歇，独占兄妹二人）。\n跨楼两拍首切第一拍调度（严守当楼只演西幻终结与感官错位临界点，绝不在本楼提前写出医院病房全貌）:\n  1. 温暖松弛顶点: 庆功夜炉火正旺，妮丝喝了半杯热甜酒犯困靠在松木长凳边，解下腰间那只带月牙旧磕痕的小黄铜怀表递到{{user}}手里帮忙上发条。\n  2. 卸防私语: 困得眼睫轻颤的她难得不顶嘴，脸颊泛着酒后暖红，含糊嘟囔着明天领了金币要买更好的火晶粉，也要替哥哥换件挡风的新旅披，呼吸渐趋绵长。\n  3. 感官冷切临界: 就在{{user}}手握微温黄铜怀表、听着壁炉松柴噼啪与怀表齿轮滴答声咬合的一瞬，清脆机械走针声在耳膜里一拍拍变冷、拉直，化作规律而冰冷的电子长鸣“滴——滴——”；橘红火光在视野边缘被刺目的冷白光线吞没，麦酒与松木暖香骤然散作微苦冰凉的陌生药水气息。\n  4. 戛然而止定格: 必须精准定格在炉火声消散、冷白光铺满视野的一刹那收尾（不替{{user}}写心理惊呼，也不在本楼展开下一幕场景），并在期末状态块填「怀表：表壳微温」与「进度：钟楼归来」，交由后台翻面开启下一楼。\n</本幕核心大戏_M2_停摆的炉火_第一拍>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m2_hearth_cut:导演台本·M2停摆的炉火第一拍","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m2_ward_wakeup","worldFlags":["in_modern","modern_entry_pending"],"entries":[{"name":"一次性起手导演·七号白昼睁眼","enabled":true,"strategy":{"type":"constant","keys":["病房","查房","奥萝拉","妮丝","睁眼"]},"position":{"type":"at_depth","role":"system","depth":3,"order":91},"content":"<一次性起手导演_七号白昼睁眼>\n本楼使命:\n  承接上一楼感官硬切，正式落入【圣白桦临床医学中心 · 第七特护病房】晨间查房首幕（演完本楼自动退场）。\n镜头起手与零代打定格:\n  1. 冰冷现实落点: 没有过渡旁白解释，直接睁眼便是刺目整洁的冷白病房顶灯、床头心电监护仪恒定 60次/分 的电子“滴——滴——”声与挥之不去的医用酒精氯己定微苦气味；{{user}}身着白大褂坐在陪护折叠椅边，手里握着冰凉的不锈钢病历夹，因连轴值班留有淡淡耳鸣与困倦。\n  2. 熟悉的脸、不同的人: 身穿白底浅蓝翻领护士长制服、戴金丝圆框眼镜的「奥萝拉」合上护理夹，推着不锈钢治疗车站在床侧，温和提醒七号床该做早间查房与核药，并顺手把晨间医嘱单与装着白药片的小药杯递到你面前。\n  3. 七号床上的妮丝: 洁白病床上，穿着略显宽大蓝白条纹病号服、手背贴着留置针胶布的现代妮丝偏过头来，金色长发用白发带松松束着，枕边露出那只带月牙旧磕痕的旧黄铜怀表。她清瘦苍白的小脸弯起绯红眼眸、露出一颗熟悉的小虎牙，轻声唤你“哥哥”，心疼问你昨晚是不是又在值班室熬通宵改方案了。\n  4. 巅峰留白: 定格在妮丝仰头微笑、护士长奥萝拉将医嘱单与药杯递至你眼前的刹那戛然而止；严禁替{{user}}编写任何震惊、质疑、追问或接药动作。\n</一次性起手导演_七号白昼睁眼>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m2_ward_wakeup:一次性起手导演·七号白昼睁眼","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_stranding_return","worldFlags":["in_modern","modern_stranding","stranding_return_ready"],"entries":[{"name":"导演台本·滞留好转之夜怀表卡停回归","enabled":true,"strategy":{"type":"constant","keys":["病房","报告","好转","怀表","入睡","夜班"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_好转之夜与卡停的秒针>\n触发时机:\n  首轮靶向药物观察已产出首次阳性好转报告的傍晚至深夜，于第七特护病房陪护妮丝入睡时自然触发。\n四拍回归调度（当楼严守现代医院外壳，在感官置换临界定格）:\n  1. 阳性好转高点: 傍晚检验科送来首次临床阳性好转报告（异常脑波回落、低热褪去）。现代妮丝晚饭难得多喝了半碗炖汤，苍白脸颊浮起一丝血色，眼睛发亮地拉着你袖口，小声跟你约定等出院那一天回老屋做热菜、重新把落下的数理课补回来。\n  2. 枕边怀表上弦: 深夜病房熄去主灯，只留床头监护仪柔弱冷光。你替睡熟的妮丝掖好被角，把滑出枕边的旧黄铜怀表放稳并拧紧发条，坐在陪护椅边合眼小憩。\n  3. 整点卡停与感官冲碎: 原本与监护仪精准同频的秒针在整点突然“咔哒”一声死死卡停，表镜斜着浮现一道细窄冰裂纹、表壳传来反常灼热震颤；床头监护仪平稳的电子滴答声骤然被北境山林狂暴冷风与湿松柴爆裂声冲碎，惨白墙面在视野边缘翻涌成暗红火光与雨雾。\n  4. 定格与申报: 在感官置换临界点果断收尾（不在本楼提前展开西幻全貌），期末状态块填「怀表：指针卡停」与「进度：怀表卡停回归」。\n</本幕核心大戏_好转之夜与卡停的秒针>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_stranding_return:导演台本·滞留好转之夜怀表卡停回归","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_fantasy_return_shock","worldFlags":["!in_modern","fantasy_return_pending"],"entries":[{"name":"一次性起手导演·回归西幻雨夜暴击","enabled":true,"strategy":{"type":"constant","keys":["古道","岩棚","妮丝","高热","魔力","古兰","奥萝拉"]},"position":{"type":"at_depth","role":"system","depth":3,"order":91},"content":"<一次性起手导演_寒夜惊醒与彼岸暴击>\n本楼使命:\n  承接滞留期好转之夜的怀表卡停回归，正式落回北境雾林古道避风岩棚的深夜雨幕（演完本楼自动退场）。\n暴击起手与群像错位调度:\n  1. 躯体残感落点: 睁眼重回粗布旅袍，耳畔是刺骨雨声与湿柴噼啪；{{user}}躯体客观残留短暂耳鸣、额角冷汗与掌心仿佛刚握过冰冷病历夹的微凉错感（严禁替玩家写心理独白或下结论）。\n  2. 残酷反差暴击: 前一秒病床上的妮丝刚因那剂靶向药笑着约出院，这一秒岩棚火堆旁的西幻妮丝却无端高热蜷缩、浑身冷颤，白色短披肩法袍浸着冷汗，指尖连一星微弱火光都聚不拢，魔力回路无端干涸溃散。\n  3. 全员纯西幻反应: 奥萝拉跪在毯边额角渗汗，二阶圣光术柔光笼罩却查探不出半点外伤、毒素或诅咒源头；古兰沉着脸提重剑守在岩棚口风雪处，低声将其疑为白石旧修道院残留的精神魇咒余毒；伊丝娜收起懒散压低猫耳，目光敏锐扫过你反常的神色与妮丝腰间卡停的怀表。\n  4. 妮丝嘴硬与留白: 烧得眼尾通红的妮丝察觉你醒来，仍强撑着把发抖的手缩回披风下，哑声逞强别碰她额头、才不是发烧。定格在她颤声逞强、奥萝拉束手无策望向你的刹那戛然而止。\n</一次性起手导演_寒夜惊醒与彼岸暴击>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_fantasy_return_shock:一次性起手导演·回归西幻雨夜暴击","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m3_seesaw_pain","worldFlags":["returned_from_modern","!m3_done"],"entries":[{"name":"导演台本·M3苦药与枯竭的火种","enabled":true,"strategy":{"type":"constant","keys":["妮丝","苦药","魔力","阵痛","高热","独处","处方"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_M3_苦药与枯竭的火种>\n触发时机:\n  第三幕双界交错期，当一方妮丝因你的给药或控药抉择被推入明显受迫痛点、且进入兄妹私密独处时触发（按当前所处现实层自适应演绎）。\n五段式导演调度（零代打）:\n  1. 自适应困境舞台:\n     - 若当前在西幻侧: 北境求医营地或驿站夜宿，同伴外出巡夜/寻水独留二人；西幻妮丝寒夜突发高热与魔力干涸，以为自己魔力根基废毁、将沦为拖死小队与哥哥的累赘。\n     - 若当前在现代侧: 深夜第七特护病房，夜班巡房刚走；现代妮丝因药量不足突发神经阵痛与心率波动，白日又刚传出古兰主任拟撤你管床权的风声，她以为自己无药可救还要毁了哥哥前途。\n  2. 外壳防御: 西幻侧把施法失败发抖的手藏进毛毯嘴硬怪夜风太冷；现代侧咬白下唇把痛哼咽回去，强挤小虎牙笑脸骗你只是做了噩梦。\n  3. 本能受迫与防线击穿: 寒颤或阵痛阵阵冲刷理智，冷汗浸湿金色鬓发，违背意志往你掌心温度蜷缩；怕成为毁掉兄长的包袱，要强或懂事的外壳寸寸剥落，眼眶通红低唤“哥哥”。\n  4. 矛盾微动作: 嘴里急着劝你别管她或别顶撞主任，一只手想把你往外推让你自保休息，另一只发烫或冰凉的手却在半途死死攥紧你衣襟，指节泛白也不肯松开。\n  5. 高潮定格: 定格在她额头抵住你胸口发抖喘息、腰间或枕边旧黄铜怀表清晰走针的一瞬戛然而止；待玩家做出回应与处置后申报「进度：痛点独处」。\n</本幕核心大戏_M3_苦药与枯竭的火种>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m3_seesaw_pain:导演台本·M3苦药与枯竭的火种","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m4_and_endings","worldFlags":["returned_from_modern","m3_done"],"entries":[{"name":"导演台本·M4同调怀表大限与第四幕终局三向收束","enabled":true,"strategy":{"type":"constant","keys":["大限","手术","阻断","暴风雪","钟楼","抉择","怀表","结局"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_M4_大限临界与终局收束>\n一、第三幕大限临界 · M4《同调的怀表与寒夜孤灯》（未进入第四幕前生效）:\n  1. 悬顶大限舞台: 现代侧古兰主任下达强制深层神经阻断手术通牒（或靶向剥离进入不可逆终段），西幻侧北境暴风雪封山、魔力濒临枯竭红线；于深夜反锁病房或风雪孤营独处展开。\n  2. 反常安静与惜命崩防: 面对大限她反倒不再哭闹，安静替你理平衣领，拿袖角细细擦净那只带月牙旧磕痕的小黄铜怀表，故作轻松盘算“雪停/手术之后”的家常琐事，话未说完却在喉间发颤哽住——她惜命、怕疼、更怕失掉清醒再也记不得你的模样。\n  3. 矛盾微动作与定格: 怕眼泪弄脏你衣领而咬紧小虎牙偏过半张脸，身子却主动仰颈贴向你掌心；定格在泪珠滚落手背、怀表清晰滴答的刹那留白。待玩家回应后申报「进度：大限临界」进入第四幕。\n二、第四幕终局决断与三向收束（第四幕生效，终局前严守真假零确论）:\n  现代最终签字台与西幻旧圣所风雪石殿在高频耳鸣中交叠，怀表秒针卡在最后一格震颤；严禁替玩家替选，严格依{{user}}最终抉择落入以下收束之一：\n  - 【此岸晴空】（申报「进度：结局现代」）：秒针跨过卡顿恢复走动，西幻风雪与同伴呼唤远去消散；次年秋日晴空下，康复出院、重扎金色双马尾系白发带的现代妮丝站在医院白桦林道间，嘴硬嫌你拎行李慢，低头摩挲月牙旧磕痕怀表时却无端驻足、眼尾微湿。\n  - 【彼岸篝火】（申报「进度：结局西幻」）：监护仪长鸣被风雪与松柴噼啪吞没；篝火边小法师妮丝睫羽轻颤，指尖重新跃起温热赤红微光，哑声嗔怪“笨蛋哥哥手怎么这么凉”，远处古兰巡营归来、奥萝拉端汤、伊丝娜林梢吹响平安哨。\n  - 【双界同调】（仅当羁绊达高共鸣且申报「进度：结局同调」）：既未放任强制阻断亦未熄灭彼岸火种，以旧黄铜怀表与跨越生死的羁绊稳住夹缝——现代病房里的妮丝体征趋稳免于开颅阻断，而每当值班夜握表合眼，北境篝火旁的小法师妮丝正晃着金色双马尾等你归队。\n</本幕核心大戏_M4_大限临界与终局收束>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m4_and_endings:导演台本·M4同调怀表大限与第四幕终局三向收束","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_bond_100_breach","npc":"nise","minAffection":100,"maxAffection":100,"entries":[{"name":"情感导演·100溢出刻度的那半步","enabled":true,"strategy":{"type":"constant","keys":["妮丝","妹妹","怀表","独处","哥哥","草稿本"]},"position":{"type":"at_depth","role":"system","depth":3,"order":93},"content":"<情感节点导演_100_溢出刻度的那半步>\n触发前提:\n  妮丝情意已蓄至满弦临界，一旦进入无第三方打扰的兄妹私密独处（旅店客房/风雪营帐/合门的第七特护病房），自然推进本次撕开无血缘养兄妹窗户纸的正面对峙。\n五段式心理交锋（按当前所处现实层自适应场景细节，严守零代打）:\n  1. 契机与锁门:\n     - 西幻侧: 借递小黄铜怀表让你上发条、或白日刚被外人误会成情侣的委屈积到顶点，反手把房门合上。\n     - 现代侧: 深夜查房医护离开、门扉合拢，翻出枕下旧数理草稿本夹页里那半张藏起来的独立计划，攥紧怀表叫住准备回值班室的你。\n  2. 外壳防御: 起初仍端着傲娇架子，拿发条松了、水凉了之类琐事找茬不让你走，绯红眼眸却一直锁在你脸上不肯错开。\n  3. 本能受迫与认知错位: 一旦你仍像往常那样用兄长口吻安抚或碰头，积压多年的不甘与心悸冲破外壳，睫羽急颤、耳根连带着脖颈泛起滚烫绯红；她自幼清楚两人并无血缘，一直以为在你眼里自己永远只是长不大的养妹、怕挑明就会失去留在身边的资格，此刻退无可退，干脆红着眼眶点破彼此本无血缘，直白质问你还要拿“哥哥”这个壳子躲她到什么时候。\n  4. 矛盾微动作: 嘴上逞强说只要你现在退开她就当什么都没发生过、绝不缠着你，两只微颤的手却死死揪住你的领口或白大褂衣襟，把你往下拉近到呼吸相闻的寸距，根本不给退路。\n  5. 高潮定格与结算: 定格在她仰起发烫脸颊、绯红眼眸水光微晃、小虎牙轻咬下唇等待你回答或行动的刹那戛然而止（严禁替{{user}}写回应、吻或推开动作）。待玩家接住或跨过界线后，在期末状态块申报「进度：破窗越界」。\n</情感节点导演_100_溢出刻度的那半步>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_bond_100_breach:情感导演·100溢出刻度的那半步","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"director_bond_110_vow","npc":"nise","minAffection":110,"maxAffection":110,"entries":[{"name":"情感导演·110越限心跳与未完之约","enabled":true,"strategy":{"type":"constant","keys":["妮丝","妹妹","怀表","独处","名字","大限"]},"position":{"type":"at_depth","role":"system","depth":3,"order":93},"content":"<情感节点导演_110_越限心跳与未完之约>\n触发前提:\n  窗户纸已撕开且情意推至深水顶点，于风雪孤营或深夜反锁病房的二人私密空间中自然触发本次跨越生死的成年伴侣定情戏（若恰逢大限临界可与主线大限自然合流）。\n五段式心理交锋（严守反附庸风骨常驻与零代打）:\n  1. 外壳退去: 面对现实重压与未知明天，她收起平日尖刺，安静替你理平褶皱的衣领，拿袖角细细擦净那只带月牙旧磕痕的小黄铜怀表，强作镇定盘算熬过今夜后的家常琐事。\n  2. 本能受迫: 话至一半喉间发颤哽住，指尖微凉轻抖——她惜命、怕疼、更怕再也记不得你的模样，不舍与恐惧冲散了伪装的乖巧与傲气。\n  3. 首次直呼其名: 在以为今夜或许是最后清醒时光的真挚下，不再借傲娇或病弱讨巧，首次羞红耳尖在无人处直呼{{user}}名字，认真剖白从小到大的依恋早已长成想要平视并肩走完余生的爱意，求你在还能牢牢记住彼此温度时给出不留遗憾的回应。\n  4. 矛盾微动作: 怕眼泪弄脏你衣领而偏过半张脸咬紧下唇，身子却主动贴进你怀中，滚烫脸颊蹭上你掌心，毫不设防地将整个人交到你面前。\n  5. 高潮定格与结算: 定格在她紧握你手掌贴向自己剧烈起伏的心口、旧黄铜怀表在寂静中清晰滴答作响的一瞬戛然而止；待玩家回应定情后，申报「进度：死生定情」。\n</情感节点导演_110_越限心跳与未完之约>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_bond_110_vow:情感导演·110越限心跳与未完之约","hosp_npc":"nise","hosp_group_npcs":null}}]}];
  root.HOSP_UI_ASSETS = {"fantasy_bg_tex":"data:image/webp;base64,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","fantasy_corner":"data:image/webp;base64,UklGRjgnAABXRUJQVlA4WAoAAAAQAAAAswAAswAAQUxQSJMTAAAB/yckSPD/eGtEpO4TDtu2kSTLud/pv+HdvTOugoj+T8CS8P3mFEbMyodZGbCTG0OkPUQKgLPyABNuA5oTopkAkm76NmP77Puwpeh2q0ijZh64I5dcsoaOrVLS2bgj3TpoOk5K9l9R2t2tQBu2bWvsNtd1P680swzh2mGGMjMzczhlZmZmZmZm5rR7J+U2DOU6hTDbQcex10h63/uHNMsr6fHpd0RMAP8XygwqKUpBJDqkUiJlV8Vh6OqFQnE41+qQ7ZLsENhBJKfJrCtOlfNm6tffqiHC2XIohwy4qlPuZEcpoYh2MaZ1dBmh1Klymx3KEbZCjrqXFSKiOLAppC5QKgq3VdUVqCs5kxQTukLkXNWd61KE3MoESLmii8CZupQIUUCRSjVpcylV5Tj+ads9jgkgRmAQ4nr54G181badWF6BEZZ7Ai9B4K2RB7QVFrgnQJ4jwEsT7oEACwOaY0CAEUZQqk04AtCQAYGFEUs1Yjm9FIFBLKsBxPJ63lyznF7KYEQKAOGhvukLwKhnscwWzoYkAViA0RxrjrBYblOKnGJO35pj9SxsgWzUg+Iklt9gYYzxvIglgElAyQkwyEApCDCAwMwxwoKIpdBNANrUM8KQC5on04MIlpgLAdbWCIwAgYtTYskFMALjim/8urnn46ZdYOYmrvOylFKd/o0N+x1xoyyGZWqWt0PzkBg0whowMthgUxq7ufDEn3xzcyN1ZvHXMsIAjqsfD3C7M0qbGXYcfdrKLW0upmSyFLWNSxQnrNS+8A8q88rkfd8HVn/GbR7C6ec/nlSNAxWry6WgzC73ebCsOVLxAD3Uw4Dom9q/efYttmOJd/+Dihku9SuZVFXNbbZ0HRqAf3/4M1yX02MuDc/pFn7zc6pUw4lu5ohLvviRDSzj47PcM0TkAhgZGQSYgdJ12ax7KP1IEO5u+oEHhAD3PL30V2kGJE50Q1+SK/7z2u8yzfO6pDnVYrzo1buEmGt9SxVQ8yrPANFPbH7fh66soizFUvuxlHuDpQOxVAMyYjqdTNh8KlGFAKouXvDG7dvS69vaOEVA6Pt5s40EsvOU77/irCp76Jnf3DigyAd++MHMij1kuEoFqHRE2VLAYHCe6L/v+4yr7HmQ/KUmeY4xYqkGBBT++uaX/GjfbagZrrp9vnBvtxWl9Fy0wC7dhp44yY5M30Uq1Ouf912iQHjvdYf8IjIE5Ykf2HGWVIp6LpOaG66LHi91qXKhXwiXCb996elEWYJ87vp5MsJLMH1Brs9/7wcfvZPoGFTKD/rCrrOkojoBYsr67oaP/ZQgcajP+lczGUjQJLopn37FxpSp23e8+vuHVh1ReO/L3FR2rc2AIl21ftcX/vAyIW135hXr1te1MaWmUZQy3fzOd7dV9jxWrTbgHi4sdQiVdOGUujqTuSFe96Y0q8gTvveIs6LAaW88Oy08bdVGoXjO/VevuOV7VFzirde8aLeWKJ6c8rh/12pufvwkjvjBxO2un3tIoyjBqY99WhSX7i0/rBaPvN1/g+A2z1q7cLODz66K00mfeOltmVXklE54walUpfQ0md1n+1YMluKCrZ4FFmDy5Nu4K2goqD7y/M7hMvnn14++1frksur5wFl/AYQA/v3Kl1cu+I1rX/YyNYluuv7g49jlx3eY1Rvvdxp7/OyWizXddPEn//+LL69ymbwYuPJYQAxu+OH9L43C2humx71x30bhPL327R/aQkhQyk6vK2K+xJLFQDf58pNTx1yxzX7MkkqkT75iU9xubUu8h6mUEoORpOCDD7lRq7s+qOMhX1rTJHWTa55f3rxvG6W+6sN/f8eBs4pueuYTj0vpNpSFsyYpFEkCUJKYnPmlVzrvfce/sOZdT6FJdFU6/UtHnwWQ7vmOO7YxJ4IhI7HEMv3HrUvxgITW4BqrfdnHWWi2xVVzgoJBTRksUc64qbX9HSLNDvjMvZukXAnaZJUKaIM8+dUTL5yWvAPmNBKDMakY7OJk5OldTpos8pgPrWkl5ykbT/7nubOD7nErmgRyD9sDYqtf/r4kG0XHnoHAKof8NMoim5CjjoGIg34SIfqeAlvuDhDfPLxJ2FYCKEUSpT76EYUZbAQWiIHEJ49U1YOElW92BsDun7+vA7KnDHYOQBjojJHYapv0wo8xuP3Db4QGDv1RHStXl7qLbnp/poBqPuEjmAiqdvW+DuLpuW2bjdXvb9kFgHp9l+rke8a29coVDYTvuKMqoOZG+Q9EAqXmfqDu0esqVfU1e31vxyzALkAEIMCYLJvlNEQc+911V+jW73/aamMJzb5/g11WbrtAiJRfdQsUCZ6cFy+7C6Ro+DDtQrmLu65b3LxlzU5FW+M45+LdV00ntZXrbu0XQSF2OD37EyC5ufvjc+WqtIoQMoPCgJhrgMKg0VDOxYBEqWCLV+5NmwRgBcMZlTXnP6qCbV/Rdo2veNI2cMCbaac2sgSQGVwKJIDiMKTOX7sx1Pc8wU3jr94Qtj34vQtFIGFwzwNLNwip5N6wrbquVRjMjqCbBYABMiAEEI19+tHHnOWuy03xmcccv0CzUAAbwBLy0gAXyVAEROPNJx7zN7vpukVfc9xv996HLgDTF30DWooZlExfPTvKMV85rk1DYKMQIPp2sXtCahrbnrU557ax7Wahs40AIynYehcMYJDaWbbdNl3XdbNi04RKMcMDZgkymH7XUTQw6Jg9diPc9S9uc+5JEnOdo2KpbgEUQKTStR2mZsnJZSuco2LJpZk1TZs7oHJuW3DierrhQJcl5MmXqFKw69/dDiAx7DyBqy+84NxNXa5Xbrvr7rtuS+kSCCBSeALn/PvCCzZszGnFjjvuc7Mm6lKWUmq46J+XXHDJ5nayzao1+xywaLeznDsESsm1uOasC8/bUNURTVrRNY5Eq1qhoklNNyvucqrtk77dtXhO8P0oULP/htwNzHWpuej7P//bpR1zJ7ve+pDDJ62CvsuE/37z53/fxBKnh7z8T0w8x7DhKz//05Ussb7hk4+xZ11nAIeu+cHRJ51vrqdKzBeLCKh5j2dLQxs/84kNQEiAKQZu8cKn0CZA5qrPfmojhAQWUMrsH5/+6HkMO/h/rz8XFBqyC3Cf37rpABwc/eYzgJCWwcgDmuMcAmsgx0N+AZB0x65bimDDTzaQKJi5ksgc8sk1bY+zf7aRqriwREXF7Jjz5jS/OZfKxSxRkQK93Z1B3vKzM0jYheuxAOyKNesLILa70B5wL6/aRN2ZrY7oDvzxjTOg9dRdx1a6dBWXXUJGZbJIVQpbn8STm2zKZBNVyVyPFWBhwM9w5IGV/50DqNvlvmCWter2P84l77QCm2U12kcFbocKy6qaF6fsdAAqXK/NXE+eReoAQntdWTQglPza7bNY5ro9bDrb8xYsv7hNDbedFrHMqvj1hLti/hcNM/+CWgAlnfccZQ8ARadfFV4uqu7L/ibV8mGe75N2Qix7aI9NV69VXN9cGGzKvZXo5/TtE+oypzjnKyWWPbz2k2sV1wHmvrsRXIfBox9JcH0v3UDxaZXoW+VXMoCdqYGp+V8OENepQPyvFr+GakCcBTYIKv58Udn2p1ynSrqOSOI6juB/NuW7kXpm00yGgf+++hEZIF8X/zfnDpCrS9cioCIkcM/lb1kBFMZm6UCYUwVQQ43BdpR99qAqhVGaERR+QkDFw1rUx3nycsxIjQowfLEkzGWLlYNBlU9ptFQLgOCjuYLzro2cNFDqf/zeZayQsAXv6lJa/0+cKB7gtCZ5tBQk4D1N3Z0CuFTJIPgrYqx2DYPvX+TXBpXqgvuui0LwXzxa3A29T6f9u85WXP2oXxsTvpTxauPeR684RgVyesJp2y0gq92ER8v8D3y0Tci89ScpV4CaRUaseuIbCwe3kSenHLswizY84PFiMJG7JKwttwau3Q4ghEYNINmU+vVfP2pNrLzaySgxckXf8rr9AEoOl4XVY8b0LfpRZsUxDZSne6LxEoDFUMmrkmglzF4jRhV90berzX9ub7gHWXBDxqvzwHCpvvphuOwe79k2i7sojxa8lFx/6wlIcEjXqtr0GGu0JNCcyO9WDar5iUunV51TlbFSmOtSX3imBVR6umea/uXTkcdKO+SsBKKXdJibynyoSx45EzZOd7/tbxJQ83rPUkkX/4qxUmOLUn3nM/9euPOuCqhYc37pKkiXCzRKAqBUH34R8BUGF37m1gKzYh86j5EOcNrwJlWdIhvpdse7ycHgXvfeThohBSj6M8Fg4rn2lpwRpOxX+sfECMn0PSQUOz39AreZviZ871bSCOmHb7E9daTE4H4nu1UvfBKIEVohkXf5QQWwqlez09nFoHLlOlIwRg0QnX/76Fvd61NvIAET3uYOvHIjwTgtPaKxZ/Z9B5IOd1ZZuD1ipGrAXTNry+W7E0AVRzjDIyKPHHVd13btTSIBEz5ot3e/Zw7GajeAgVJ/9KtJqL3xH3ZQfcLvI4+WZimQfvge4M5f3b+Dr+dgtAqDGTTpuKM33/6wSRv14i8p48Vghl3wBCg5iv52pkaNZCFwFS1gpaDjpJwYrx0YwOYzCztXWAXoOINxa7Cgm3zpRUk33S6vrCBzDh4xCUBAqTYefNWJ291g8S1PmVV4/fiBNudFv0mTq8+8cDNYzTWM2a5nnLs2X3iDqCaxHYJmNoLSSVfnPPNbUSkBKHejBpCzXvp9N113+b6tEIAYtQYknnnLrs2NjxZUvYhRIwZfyHc8yzM/o40GcD0ZNQYLXqibbem6pnnP7UqD5cnqUROAzfPhNZ51zbY/2G8GlNgNjRgzKOr3/XVSUrvnsQ9ywtxcY6ZgEC3RPK+jRLPfvkXAnV1GTGbQ5PSHt9cdqe1AyXfeuWi8FNQrUNKbf7XQKQmhds0jSeMlMyiwedJZ04wEyM+aWqNGsACUuODx14TpR3vrF+RqtCQQIIBcH/+nVAaI9s33a2uNlIpB9+p275uWGJCYfvueLTFOAAOvoEoVa38Thfm5mr3lPcQoCcDwSmq4/V/MkrOqY/ZFY8QMvozqYT/Y5Jl7HrK7hQtvoRghGnoF8cZr3LQAYtDQhe9PGiEFhHkFFTu8YubCfEOebHwcwTjpv5Qqwf0upcwxpjr2xQRjNIElXkSFJtw/PM+uXv5+EqM0M/hiKqDi1Chz8uQFH01mvNgYQI6K4TzzF6jFSA0GJ72Uj7xtFwNtvnAnBWNVIEEBotvtfYW+veg3UjFmjTCg9NldOxnA+doDFePFDApSfvpDZomSQfYpIcarhgpR9npzl3BdA/bHqUZMHgrwu9Zm5eqk90cBP2vUzACbQvPgo2ZVSZcd/FNM+P6kETN3SvUahNPzLtoLLF+GR0wMreCouzUpT770bWVwtIuM2TmFV1ulOvdlKWcMXTtq+hLXHnzjLhGvvnw6c6/kUWMAcetXmlwf/50JVQCkavQ48hG3LwFvzg1sRGIyHT39Qq5/ecwuN1+b72ZRqh3QiGl7EkLlvE/9fScgB4U9R48ApO5pNU1xSggOZMwmEIMiZ6cFaCrgJnjEdOAhZE28brbvdpngtquyxksBzaFMf/u6U7vdn/Yq0e1/Z8V4ATE3T//8qhmc94ZnfLorHGHGa4c9B72ZSetIn/nj3VwO3rfEaBHGA2Wy+Qx1plg/fTftjs/zeFmBwFbWhI65l6HUPv0WXTVWOgzQ2Jdf7qdQARVv8Sy5vuByxmqLgOJfP3S33Q95XiWoNPlHaWtBU6g0SgZz/YuKvkDwCTclQWHFvozTAjhtOYiJIgmC2xzrpkvCFnu/bx9phBjh9C+JwaRD7c1dJzBo0SeEND4EAs9TbH/kKW6yAOz66NtKjM8GE/mmt2UhpYrBhS+5BSikVzJeVSa/qAEmAVRUfzZg87iIGCUVQOqq4z/y9xWPSG8IoOYl7qCESIxT94hS0UZ6wlcrIOnBLnLclNGaB6A4Fe7w55iT5SNWFo0VzYFSJo/6cQ1MeL1Le8BjczBWa9wzcqlPuTOTqmavizN+7eqi0bL0XH92JXDL0900e7/NwWjNaAku9d/f/upvb3bTtS+8b0njpWOJLrhfmtzxjZ2yxovnGFPXbLFUJQr/ukweNe5h69h1E4AM5j9EHi8d4B4lrrrV4XfbS6vubcyZiPGamZ/awx78XeDAf4bFpYxZ90wG4/dtv1ntzqkAV+IRUzAiNr4xE80BL3/tQtlGjuAaxmxmcOET36tyal56tz9qgoHFUWPApuU1lyUz+cI9L16NDWXUBIPe5txXppLaA7+uGjN2NBRFX/zNtFSze39kZ/p51MSAnczzr1Kpuue9siTkgkcPDqp/vLrKRN7BIWzGbDdgiZw+/dNpZ2WAqNCIaRAgChSecsa0MIYDAySBddmRG6MMpVGzmr7pl+ovz0keQ3mAlAC66uvfqDMGyqhpeiKih/XeNsCMXCOwcjdQ/J9zKwtTjZpM31EPOK49Cxsoo6YMgAaADoMZtwn3cjegUu2JAOpRU1BPGgjd6MAcPY2azKCip/ALFjqNHw1tud1/VVTKkU9tK48fA5LzHf4CxHO+ZDHoUVMA5DjpBxe0N370bWoCBGjUDEep6LdFSAD1qGkHcCmBFbIBQRo1HlqqGJyMmgAtSQIwxKgxyypG7rTI2ioDyfKIIbH1IhEdI/a4Xeu2SiWpU9jZ6kpy9qIpI+akZ1YuCISxICghYMwAAFZQOCB+EwAA0EcAnQEqtAC0AD49HItEIiGhFAuM2CADxLO3cLuwgWkvOvp3Nb7tTKeeuPrb19Cf949Qb/KdCnzAfs5+uXvC+h3+/eoB+0frZep3/cP+77AH6W+nP7IX9y/8npBf9r2APQAzE/4zea/4z9F/nv7V+3vrEYj+tzBz/eeZve78NNQX8p/pX+j3tHUv8H/zv8X7B3s39T/4f28+nFqWeA/YA/Wj0f78r8B/w/YD/nP+G9Vv+g/9f+j88X6F/i//j/pfgE/mn9Z/53+H9sT//+5D9x/ZT/Yz/xg04mBIBm+bxkfvk5vBDYB6nvmiYJkQVigXNRWmdea0nvfsQ/S164ClQhE9H662vpDgbXKIc2t5IxNAQQW7Ays0RW3eQoUok/UlMUDWZkpvw0fut7jV6II7jt5B+m59xlHjdAQqoBxH/xtL8SJrOwt6ov5Iqwkr+aFROlnxMvqCDyWQo945UqWm5kGyN76k2+k6+TojHgGziYOpdkl7i37YMaX+AKKv9OQ7q70+XpuM5d57XJCxdNH3un0urfWu9Pu5V29Se6nuQrGscEQwWOVHVcqFeOK5YdfHK1UniaGwZINszehh5Y94zwqUOFs4l6fZyXNGm8GkuW2Xj1gS+yVlLq6tVsdpWapDj/xvoURr5GZDAB8E+pcYcrS8FNvgeiYipj5twahG8SarY7VMp6BHgHsArqXg1YlnmZ4bbJ5WlabzlDcJ8vokcdwEVhID0ZalIl5OrESof011sMU/eu9Ps5Qkf9KeeswOHylsdqq3wAD+82RBTXg2SpirvT3mZPdVvW2VdYRmmo7JPs83yIIRgJy4fEXcxqcwnarjykDjKQTz7bxXn1INE8YCaZecpIgPKUsl5B8l+84i5YtCYKZPRkK38RV8Y8vgEOvwU4rGzTWFQCAf9XB/akMESUZItEln+1Yw09r5X9v2frpuHkTell+zGDUKkej3ERK0XqzkppxsL29uWo1dFEBzOL0pKmPntft1TWRaXXLSEkeHNCvHqwec4c/5cpZN+vfl77dyvDpINTD2K55BmPCyRIpCH8hY1ueh5YzPJDAfsjNQfE+zJGz/fK9Zj9raLElCu8B6iYjIhEaHoD45/knzoTxC2Axpk6NVizLsKBrxtdOc87O/CuZxpjUW8AIWdgErUSs8agCq45FIrORQPImou2WqQGu+gFbLAF9DEguwnvkW3B3JDnIhZKl2YC1ddG6zLKlgyhtzUBa5NfRtYIf5z5BpGx0tOKgBWzTP8W5RxHOSnBgjK9ZhqtVNI6lTH0BLF+mE4OWL3D5Swei/v+DVIuo+5xFhlvjfXW/9yEJHzVl3c1+4NvRS0vudGRWfNtk0KvBZhkxsKTdyw+Z7oz6jjJzzHhOD0m/sQ0Painp2RCWymPTrN7dhOq9FhrrXlYzzKCaS14DkFdR+ab/myhrTWrEuhrELAhPeVS6gGZQa5cv9gc04hbo6Qwxu4lzCVCigTIvnflnIhkCcLG+L22v5wVEody5iaYl3UpEu62Ht7bEk8CAEY/rkKzxWDMrB2RlNOEvbH0h5KhgxsvkQWNliVUzXkQxqENmEme9Oxv+vNY0EVKmIddJB09K0+l9tcHTYs3eCtApZb6c/5NLmYgh4vfEgFD/x8HzYCPDFvDKQZeTz5qFcxNhueggzbyH/o5bJ8xLR9PQDpgUw7+tO3ASLt/z0SmTVhe18HQjob0tTjtLuULl72EEEgf8pGVquNiOC6ZOWqpSKrExX53EIzKrZmbYWU4HYR/v5jPPSKFrdGI5ppqo2XX+yL8zcUdDpH7mXuSizNvqGR4ZUKrPDSDyN9XoxhpeN/uq0OU7AbS2ReCP3WzAbAVG+reEuqMNU2ay8dUa3kl5Orf+/UyEWF6vbbG5cJpHRf0rAXjK1elzseEfNxeYv+5Fhi+SSj2AddjVHEDsfBANtbryWAyXziV/XewzyufXq+4ZtvCxAeaptja/PTdqlzQdVHfAmwAD7R06QBrSVdrU74Ib+3YP36bpr6dMz5Hrs+N6APO6egHRJ7edvgM0ogg2dZebB74SoZxA9YdfH4Fk757ofXtbT/lcJuITLCsZi6Pmhu+rGi9QJ0VYOywa5r7g+UTVxAhj0TPzfm1fJM0ULs2p0ufd4D0FPBWzIFi+iYGtNY3DRZbyZOMlubr8aqbh+Dyk3kWckffglutjCvfyMtsHjcJtW/HZ14dgbblTCZ9Oo3NQGQq5GPSHJbjcgzPx9/DVGQbMJ7v+oMMY/T54nl+9nqnxImzemtxrBUKsbO9MQln0rXqVxOsHH3djAFr49gzByM70iV7/PW+oUPejwNsLBkbinP/I2vRG/0P0Bq3msAq+lvdJySkcZQrzB707zidhZYiBRvoDrd97cjB3AVM9UTvh8XR8Xvf4GX7UOkHhQnUa1L5oXjtXOCDswMjHaF+5Dlkhi7rZd0ESXd97AJkUgmvm1h8vaobf5QWDdY+6ToEz6Hx0ZRbcYX+NFbqfKy+7YWXNS9r+DaCGGZbESM4LPzUvLh5Iy2HdFOkLxMrpwWOdVWxwHeb2xBo6vIahdMguIxLHibSi7Wgdk3VE2gchzYsz5l6UXz0hZUmKTuZgxuV68Xtp0vu4nOyfoHuVTowI9EvUL+DUDH+ZZcxRujA22drSYwY8ankpGUHz5zxPfL54tgxPPMmmtiDERGKrMrlI0kew4kcvhbFj43qwemthJjkv06aSvLpWwACckKPjuzvuffTs7+Q7MqLiZ6vaEpfrpdTBzOe13UX7CrjlpJfcSJtwRk4P2K1Aqm9XAQ5eAVOyP0bgBhnNe8bVBi6H/Lzs/cjrqDQ4RGZOdD4561YfrYGhi1+Xghue43enIo4iD/30FQ2TNCJKx3R+0XDdZBfchSGSPtKFpQSjhE1jpwdiNRg3G/H7nP0sSjw+vMyupTrPilYAo90lECvO+/389/hyc8eLXn4F31sPdGqnNoClJnVN136XSOLlojrIsSHeGozR2WMmunA474wyEfbgh/KWDYhFYslf3OJwiGTHN77nroXAyArqrH8QEYRtL6ImriihzWFXZZmHmVAOnq7q9j5jKRfyMYIB+7oAbw9taJCQS/S323E44jtn1cq/CtyZ4xZSQgjY17uzrlqh3fD2Yi4cGZvTDGU93GEAvBlWAbN/znGUwh3xl4lRO8rvDhPabqX5J+O6LMQONEneEIC3oOt6h2li5mKR6xxeQrFQM+X34HcUa7eKkBKHDNYFxZbFhsN6U3PmQ9GZaca7tuJIKbhJ5GuVVKzSsXNZsJI7LCsNTurFjJtwtmdbdnFexI5r0iYlySudOQzFAThH6b86Su7rxfugTWDDPIZGR6H4eSrvWx433y+agWSu9WKMVkvN1kzi0tui5Wv2CR4mQMgoI/7VdUPblbI+HdBOtDLaQ1G95+/gdTSHo9zrun4D58NFMMjjP83y8lSSFNK/DLvLC13owm/nGyypJzjNgXzWg0e4CcoqN4XDPjWgvFrwyXPWMnMlhyY/EqTnp0X199ZKXXZH3s43qePwT0UYXT+vt/J99jLDj5Xm7AkjKkofHKh7s0cOX2lgMe1axSSkK7Aua2zHBJVZBOyEmzS6b+xTNAy9GGB1wSF+rarrM2jWzIMkEpjPvIjDdrqgNo0emTSJRJUPkCJmcrFy4Ovwo0YcukyzTIfFXfSANS1z7wK3GNu1tDD6AQ2btATMnqO+xLAAwZPUxCIb19/3Nx+Tun3WHwdPabhqRpHQZZ3z+X2wIfzQ+/0Dez9p9pMi3dLDRisqFQ7RRJMrGNlUne88zgLXDegDPLS28oYAOS04ADxUd/0hsDcgZYaBkNvt+/XLGT/GX3b4IhdH3EtyeWwd2kaVSX5IWU20qbb9eHBWAiFQRUyAgp9DS6V+D3bR4zfNgDnuJHr+E5t3WTcp1Qe2TFyB+1Uy3xO44sIr0FBfQYqonRUNiooEg+F0U0ELs6meuHM+LWAAhfnOKT32XOooqdkdETOlReVA+U7K9sBvBtAgnB5U3a0KxVUQlQ532Jfuzdtdj0o2Qo8NFvJBZp5TdNivQGReKqKpSwBpkZW/Cf7fRhgwTsgjIYx5SyWx35I7x/+Y6E6k+HhYk7OArO26zBrlXNQqrtoA3IhZ50Jry9EzUIuT9vnHXQSGZ9wOywaGMAeTAw8QedFmkx9Bal7SQV4tuDJEiDqYp13D2Vm0mYIFTzzuzYmd28CdXeOn9RaKlqrKXeEG83IxI03Doq/ABiF0g/euF2Gs1+1bWJsYsHgAADWA/lJpGxfbFvov9ZwoernKxC45rSUS7eburmpWBIW0sN88Qjs+I6x34mHKD/SYQUtMyHvSl+mnG8jh3Qfc7sZEov//yJnHpweCTBk2XiSKU5TLwptGFTW4uaYdiGHq3MVWSvmc+pdpviIAfLqrx0f+VzadSEjWCW5hs2LB+cCg8JbEnReL89diaGW/DK5e5nzQZt8xiFV8/jNNcGmbp0aukcqXk8DWfa3C/gMJjtVo2/bJOSZS1DtUO20hjPSQmwCXC6x8ZvWMqX6gjNLyyyaLEudWCgb2WMUq0yHELv8OoIhsumI8ocjH7Y2x+F/vBNPq/XyGFUnTxkyV/FvXXPPxDgAADc7nsvW2EFPk5Xns9vP4x4FDyFaid2P2YeTCuG8FnEmSofoNIeloscfFUNNr20AvFluNJK+d/4ePPadz2lRrL8jYOfTl1wzwwQSOTMkgLdeDRu9fKQGHLHVVKfinY0qwocRi47ab9F0tYXNLeqIU8i6RZ/MC6R8Y0yE36UMgA2ZHL0T1a5uFxuvjGm6+fT9u4bfB7aIs2EkEDzdt9zGQ6+v50PIUAkdFjHJxeZVIRqKOO3AtyxiVfPx0sLapqePIadZLS6/zIX7p5yPJJlfTAQxCHmoBVLpMMVeWv4YoIW5fI1n5Dly2zcM7y/jWMTF421Qh23EnCLscpbhuI4dAlbnBSwCzLyi5Tt+bgtqGfbpE6FSnpU/2kc4Is7B+dQ3LjHGR3P3EyRtEyRnqVRLO2R/7xwEUwDnz6lhcL1sHGU9hCMy8FgjBtRO1KMzAb7th/cT1AAlNMDChB6DAh/FuNl0P63ejJL/35fwPc2/614vgfxwArkd/yJ5fdnCEn0l5/q24ve9+bnqKBE3yzQhCumUrCl4Z61gez3xCQMHtgVu/IChfKRBSDZaB7YesMkR7lSztMpVze7Ux/4CkcwAADCXbI17xXXjnmK/3s93puWJ7oTznxgdRjOAullfBgL60fSEUGfnjpnxwwdXeBnlUMpLaiufFAvJGbd6LbHuHQwqcfdS+2GlRA2UbgSc8MUZUmdISUApFPMTPvGSQ0+slq1/tO/1N88kMXNNxIoH6CT4DLR3d6fC47LC9VX3oO0kqDqW5FVA9FOP43eFn7tmOjnsi5DqjcnEbTWsFmJwknm9EQXirkcM/wOJPCjQluy7Sa1JQV8Ma7+eoP5d8JPf820dnSC8AgSM8ws/vauXGwNGIhiAvn/gAUx3j/VvqskSOs+xGkDcxWSPycOz456ErvJInz9Alg8OTW9HrvxS7V0j0348sPnvIXU8y+A0QcxSanwhP1yLDxlA/KzSbasJA6Nt5WLmFVCA6JTbk/IQbBaKgPcADfik+jGMmG1Hmk8f2/83i3NNF9KJ7onlMTVISAGwlTJacWQAzdnUUAk4Car8ant9STqON7uIEFTyqssyHNOJviC/u8to29mxZfAOVRMp1gQS14NfH1hIsDNEn89WgeDjDYsmkWZNhCKyg6hnkiAOUwERtOQmDfjPeOaL/s0CW9bQFlZaSYdzuwzYuO73QB0f6Q3Cldsb3u71jkWixV1ET1CsfhvPWPHoEaGXR+Svlj8XLakJ/8eCJElie7ZZlhcrW4L2/eSCG7xNnvT3qkUgLMkgkMmKkpTNlH7UAxM6RiFV+xV1I4qvG2mJ7Oj+mHWoD8gE7rumMAEIoa3rNefDYZseE3LV61k+DEiEUeLtsDiUGjdfasrFSPpPIPuxH8FZneqI5cnupmi2qaeFh3BgL56qDxqRWaQovBWbOU12X54xVoC4kPE/Z84Gv+hbStJJEiXxEsfKtco0zQmPhq3/7hPZ/Twp4YoC/2kz69/58TFJ+IurAKdcKlM4lyhWpRKIkdstOn3uj5xLKG8+0McB+9hbbf7RBhz+zaUTtZBv4OFStS8NZ8jOOVVq9lK6Wgls8Z+4Ue7fpYNg4StgNG0EF4v1mhgu84F285jkbzygjSn/9nRxYoKhA+ejP6X7wj6I26a0102bH6RMqrSU/+l6iRj/nFc4zoVtH2GGnMVKD5jV+c94KC3QedWwFwfLmgm5r8doxoQv4hnOCCKDIXbXZlIA0zXWIrcpy9EneZADFa7yjIxYeSMkzXzu2euafQhVV+b8zUnNwwg8rF/6EdMBHByaKP5cTasoFGbHKaRFNV2+wGbIAdoOoTVDVoL4c4CqiYCuxc34V9KpyplPKmg7mML3E0RuHYLaaTt6GwH2cpEH24itcRbPkJcTiADc4pD9yiFxgw8z39Mjr8Q4oZJ2U3n7gAgrsIuNPvH0rnFsWmQUoHnsd4mY58zRuhGDLd/94Rn8jFVQp29rMiOGsktMYcsnmK5dRIHqFOTtLfdROYBAkCV/7Od44H5vvMydf5L/0Sn6U6XDXLxhqkggAAAA==","crystal_normal":"data:image/webp;base64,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","crystal_cracked":"data:image/webp;base64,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","bond_seal":"data:image/webp;base64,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","watch_brass":"data:image/webp;base64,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","watch_jammed":"data:image/webp;base64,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","watch_tray_bg":"data:image/webp;base64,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","modern_bg_tex":"data:image/webp;base64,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","modern_corner":"data:image/webp;base64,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","modern_bond_lock":"data:image/webp;base64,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","modern_med_vial":"data:image/webp;base64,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","modern_clip":"data:image/webp;base64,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"};
  root.HOSP_UI_CDN_BASE = "";
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));

/* === MODULE: src/core/hosp_core_store.js === */
/**
 * @module      hosp_core_store
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      建立领域无关的状态容器与24楼滑动检查点回滚器，保障按聊天会话隔离、原子落盘与删楼重roll无损恢复
 * @deps        无
 * @provides    { MAX_CHECKPOINTS, deepClone, createMemoryStorage, createStore }
 */
(function (root) {
  'use strict';

  // 24 = 默认检查点保留上限：覆盖重 roll / 删楼回退需求并控制单会话存档体积
  var MAX_CHECKPOINTS = 24;

  function deepClone(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(deepClone);
    var out = {};
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = deepClone(value[keys[i]]);
    }
    return out;
  }

  /**
   * 创建内存存储适配器（用于无头自动化测试或宿主无持久化接口时的安全兜底）
   */
  function createMemoryStorage() {
    var bucket = Object.create(null);
    return {
      read: function (key) {
        return Object.prototype.hasOwnProperty.call(bucket, key) ? deepClone(bucket[key]) : null;
      },
      write: function (key, payload) {
        bucket[key] = deepClone(payload);
      },
      remove: function (key) {
        delete bucket[key];
      }
    };
  }

  function _normalizeRecord(raw, initialFactory, migrateFn) {
    var baseState = raw && raw.state ? migrateFn(deepClone(raw.state)) : initialFactory();
    var rawCps = raw && Array.isArray(raw.checkpoints) ? raw.checkpoints : [];
    var checkpoints = rawCps.map(function (cp) {
      return {
        messageIndex: Number(cp.messageIndex),
        state: migrateFn(deepClone(cp.state)),
        meta: cp.meta ? deepClone(cp.meta) : {}
      };
    });
    return { state: baseState, checkpoints: checkpoints };
  }

  /**
   * 创建按会话隔离的状态容器实例
   * @param {Object} options { initialFactory, migrateFn, maxCheckpoints, storage, keyPrefix }
   */
  function createStore(options) {
    var opts = options || {};
    var initialFactory = typeof opts.initialFactory === 'function' ? opts.initialFactory : function () { return {}; };
    var migrateFn = typeof opts.migrateFn === 'function' ? opts.migrateFn : function (s) { return s; };
    var maxCheckpoints = Number.isInteger(opts.maxCheckpoints) && opts.maxCheckpoints > 0
      ? opts.maxCheckpoints
      : MAX_CHECKPOINTS;
    var storage = opts.storage || createMemoryStorage();
    var keyPrefix = typeof opts.keyPrefix === 'string' ? opts.keyPrefix : 'hosp_chat_';
    var cache = Object.create(null);

    function _key(chatId) {
      return keyPrefix + String(chatId || 'default');
    }

    function _ensure(chatId) {
      var k = _key(chatId);
      if (cache[k]) return cache[k];
      var persisted = storage.read(k);
      cache[k] = _normalizeRecord(persisted, initialFactory, migrateFn);
      return cache[k];
    }

    function _persistAtomic(chatId, candidateRecord) {
      var k = _key(chatId);
      // 须先完成外部持久化写入，成功后才替换内存缓存，确保写入失败时原状态分毫不改
      storage.write(k, deepClone(candidateRecord));
      cache[k] = candidateRecord;
    }

    function load(chatId) {
      var k = _key(chatId);
      delete cache[k];
      return deepClone(_ensure(chatId).state);
    }

    function getState(chatId) {
      return deepClone(_ensure(chatId).state);
    }

    function listCheckpoints(chatId) {
      return _ensure(chatId).checkpoints.map(function (cp) {
        return { messageIndex: cp.messageIndex, meta: deepClone(cp.meta) };
      });
    }

    /**
     * 原子提交某楼结算结果并写入滑动检查点
     */
    function commitTurn(chatId, messageIndex, nextState, meta) {
      var idx = Number(messageIndex);
      if (!Number.isInteger(idx) || idx < 0) {
        throw new Error('Invalid messageIndex for commitTurn: ' + messageIndex);
      }
      var current = _ensure(chatId);
      var migratedNext = migrateFn(deepClone(nextState));
      var filtered = current.checkpoints.filter(function (cp) { return cp.messageIndex < idx; });
      filtered.push({
        messageIndex: idx,
        state: deepClone(migratedNext),
        meta: meta ? deepClone(meta) : {}
      });
      if (filtered.length > maxCheckpoints) {
        filtered = filtered.slice(filtered.length - maxCheckpoints);
      }
      var candidate = { state: migratedNext, checkpoints: filtered };
      _persistAtomic(chatId, candidate);
      return deepClone(migratedNext);
    }

    /**
     * 更新当前状态但不新建楼层检查点（用于本地胶囊直通动作）
     */
    function saveState(chatId, nextState) {
      var current = _ensure(chatId);
      var migratedNext = migrateFn(deepClone(nextState));
      var cps = deepClone(current.checkpoints);
      if (cps.length > 0) {
        cps[cps.length - 1].state = deepClone(migratedNext);
      }
      var candidate = { state: migratedNext, checkpoints: cps };
      _persistAtomic(chatId, candidate);
      return deepClone(migratedNext);
    }

    /**
     * 回滚至不晚于 targetMessageIndex 的最近检查点；若目标楼层早于全部检查点则恢复初始状态
     */
    function rollbackTo(chatId, targetMessageIndex) {
      var target = Number(targetMessageIndex);
      var current = _ensure(chatId);
      var kept = current.checkpoints.filter(function (cp) { return cp.messageIndex <= target; });
      var restored = kept.length > 0 ? deepClone(kept[kept.length - 1].state) : initialFactory();
      var candidate = { state: restored, checkpoints: kept };
      _persistAtomic(chatId, candidate);
      return deepClone(restored);
    }

    function reset(chatId) {
      var k = _key(chatId);
      var fresh = { state: initialFactory(), checkpoints: [] };
      _persistAtomic(chatId, fresh);
      return deepClone(fresh.state);
    }

    return Object.freeze({
      load: load,
      getState: getState,
      listCheckpoints: listCheckpoints,
      commitTurn: commitTurn,
      saveState: saveState,
      rollbackTo: rollbackTo,
      reset: reset
    });
  }

  var api = Object.freeze({
    MAX_CHECKPOINTS: MAX_CHECKPOINTS,
    deepClone: deepClone,
    createMemoryStorage: createMemoryStorage,
    createStore: createStore
  });

  root.HOSP_CORE_STORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_data.js === */
/**
 * @module      hosp_app_data
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      建立《医院》全卡静态配置、枚举别名映射、13件WebP资产清单与v1至v2幂等存档迁移真源
 * @deps        无
 * @provides    { SCHEMA_VERSION, REALMS, LIMITS, LOCATIONS, PERIODS, PERIOD_ALIASES, WATCH_STATES, INTERACT_EFFECTS, INTERACT_ALIASES, MED_EFFECTS, MED_ALIASES, MILESTONE_ALIASES, CAST_PROFILES, ASSET_MANIFEST, buildInitialWorld, migrateWorld, clamp }
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = 2;

  var REALMS = Object.freeze({
    FANTASY: 'fantasy',
    MODERN: 'modern'
  });

  // 数值常量严格对齐《状态机_架构说明.md》第五节公式真源
  var LIMITS = Object.freeze({
    BOND_MIN: 60,                   // 兄妹羁绊下限：受挫筑墙而不退成陌生人
    BOND_INIT: 85,                  // 无血缘养兄妹开局高初始羁绊
    BOND_SURFACE_MAX: 100,          // 表象刻度分母与破窗前软锁上限
    BOND_OVERFLOW_CAP: 110,         // 跨过 100 节点后的半明牌期上限
    BOND_HARD_MAX: 120,             // 跨过 110 节点后的硬封顶
    DUAL_RESONANCE_BOND_MIN: 115,   // 第四幕【双界同调】高共鸣门槛
    VITAL_MIN: 10,                  // 西幻魔力安定下限（保留垂危抢救空间）
    VITAL_MAX: 100,
    STABLE_MIN: 0,
    STABLE_MAX: 100,
    ALERT_MIN: 0,
    ALERT_MAX: 100,
    GULAN_ALERT_CRITICAL: 80,       // 古兰主任启动撤权会诊警戒线
    STRANDING_MIN_DOSES: 2,         // 滞留期首轮靶向疗程达标剂次
    STRANDING_MIN_STABLE: 74,       // 滞留期阳性好转回归稳定度门槛
    STRANDING_OVERRIDE_ALERT: 8     // 滞留期违背规程被院方代签的额外警觉增幅
  });

  var LOCATIONS = Object.freeze({
    inn: Object.freeze({
      id: 'inn', realm: 'fantasy', label: '灰鹿旅店 · 一楼火塘', shortLabel: '灰鹿旅店',
      aliases: ['灰鹿旅店', '旅店', '火塘', '旅馆', '灰鹿', 'inn']
    }),
    road: Object.freeze({
      id: 'road', realm: 'fantasy', label: '雾林古道 · 避风岩棚', shortLabel: '雾林古道',
      aliases: ['雾林古道', '古道', '雾林', '荒野', '岩棚', '北境商道', 'road']
    }),
    abbey: Object.freeze({
      id: 'abbey', realm: 'fantasy', label: '白石旧修道院 · 钟楼', shortLabel: '白石旧修道院',
      aliases: ['白石旧修道院', '旧修道院', '修道院', '残破钟楼', '钟楼', 'abbey']
    }),
    ward7: Object.freeze({
      id: 'ward7', realm: 'modern', label: '圣白桦临床医学中心 · 第七特护病房', shortLabel: '第七特护病房',
      aliases: ['第七特护病房', '七号病房', '特护病房', '病房', '七号床', 'ward7']
    }),
    office: Object.freeze({
      id: 'office', realm: 'modern', label: '特护课题组 · 办公室与值班室', shortLabel: '课题组办公室',
      aliases: ['课题组办公室', '办公室', '值班室', '督导室', '诊室', 'office']
    }),
    basement: Object.freeze({
      id: 'basement', realm: 'modern', label: '地下一层 · 检验科与封存病历库', shortLabel: '地下一层档案室',
      aliases: ['地下一层档案室', '封存档案室', '封存病历库', '档案室', '检验科', '地下一层', '地下室', 'basement']
    })
  });

  var PERIODS = Object.freeze(['清晨', '上午', '午后', '傍晚', '深夜']);

  var PERIOD_ALIASES = Object.freeze({
    '清晨': '清晨', '早晨': '清晨', '凌晨': '清晨', '拂晓': '清晨', '黎明': '清晨',
    '上午': '上午', '早查房': '上午', '白天': '上午',
    '午后': '午后', '中午': '午后', '下午': '午后', '正午': '午后',
    '傍晚': '傍晚', '黄昏': '傍晚', '日暮': '傍晚', '晚间': '傍晚', '晚上': '傍晚',
    '深夜': '深夜', '夜里': '深夜', '夜晚': '深夜', '午夜': '深夜', '半夜': '深夜', '值夜': '深夜'
  });

  var WATCH_STATES = Object.freeze({
    normal: Object.freeze({ id: 'normal', label: '走针平稳', aliases: ['走针平稳', '平稳', '正常', '走动平稳', 'normal'] }),
    sync: Object.freeze({ id: 'sync', label: '表壳微温', aliases: ['表壳微温', '微温', '同频', '同频滴答', '节拍异化', 'sync'] }),
    jammed: Object.freeze({ id: 'jammed', label: '指针卡停', aliases: ['指针卡停', '卡停', '卡死', '卡死骤停', '骤停', '停摆', 'jammed'] })
  });

  var INTERACT_EFFECTS = Object.freeze({
    warm: 1,
    tease: 1,
    intimate: 2,
    cold: -2,
    none: 0
  });

  var INTERACT_ALIASES = Object.freeze({
    '暖心': 'warm', '温暖': 'warm', '温情': 'warm', '关心': 'warm', '照料': 'warm', '安慰': 'warm', 'warm': 'warm',
    '打趣': 'tease', '斗嘴': 'tease', '拌嘴': 'tease', '嘴硬': 'tease', '挑刺': 'tease', 'tease': 'tease',
    '亲密': 'intimate', '越界': 'intimate', '越界试探': 'intimate', '拥抱': 'intimate', '亲吻': 'intimate', '相依': 'intimate', 'intimate': 'intimate',
    '疏远': 'cold', '冷淡': 'cold', '冷落': 'cold', '争执': 'cold', '推开': 'cold', 'cold': 'cold',
    '无': 'none', '常规': 'none', '平淡': 'none', 'none': 'none'
  });

  var MED_EFFECTS = Object.freeze({
    give: Object.freeze({ stable: 10, vital: -16, alert: -5 }),
    reduce: Object.freeze({ stable: -6, vital: 6, alert: 10 }),
    skip: Object.freeze({ stable: -14, vital: 14, alert: 20 }),
    none: Object.freeze({ stable: 0, vital: 0, alert: 0 })
  });

  var MED_ALIASES = Object.freeze({
    '足量': 'give', '按嘱': 'give', '按嘱给药': 'give', '足量给药': 'give', '给药': 'give', '服药': 'give', 'give': 'give',
    '减量': 'reduce', '减药': 'reduce', '半量': 'reduce', 'reduce': 'reduce',
    '停药': 'skip', '扣药': 'skip', '暂缓': 'skip', '暂缓给药': 'skip', '调包': 'skip', 'skip': 'skip',
    '未给药': 'none', '无': 'none', '未到给药': 'none', 'none': 'none'
  });

  var MILESTONE_ALIASES = Object.freeze({
    '无': 'none', 'none': 'none',
    '初探交心': 'm1_done', '第一幕完成': 'm1_done', 'm1_done': 'm1_done',
    '钟楼归来': 'm2_done', '庆功异响': 'm2_done', '第二幕完成': 'm2_done', 'm2_done': 'm2_done',
    '怀表卡停回归': 'stranding_return', '怀表骤停': 'stranding_return', '好转之夜回归': 'stranding_return', 'stranding_return': 'stranding_return',
    '切换现实': 'realm_shift', '梦醒切换': 'realm_shift', '跨界切屏': 'realm_shift', 'realm_shift': 'realm_shift',
    '痛点独处': 'm3_done', '第三幕中段': 'm3_done', 'm3_done': 'm3_done',
    '大限临界': 'm4_done', '进入终幕': 'm4_done', 'm4_done': 'm4_done',
    '破窗越界': 'bond_100', '心防突破': 'bond_100', 'bond_100': 'bond_100',
    '死生定情': 'bond_110', '伴侣定情': 'bond_110', 'bond_110': 'bond_110',
    '结局现代': 'ending_modern', 'modern_sky': 'ending_modern', 'ending_modern': 'ending_modern',
    '结局西幻': 'ending_fantasy', 'fantasy_hearth': 'ending_fantasy', 'ending_fantasy': 'ending_fantasy',
    '结局同调': 'ending_dual', 'dual_resonance': 'ending_dual', 'ending_dual': 'ending_dual'
  });

  var CAST_PROFILES = Object.freeze({
    nise: Object.freeze({
      id: 'nise', name: '妮丝', aliases: ['妮丝', '妹妹', '七号床', 'nise'],
      fantasyRole: '二阶法师 · 养妹',
      modernRole: '特护患者 · 养妹',
      fantasyOutfit: '白色立领短披肩法袍、红丝带结、纯白过膝长袜、白色短靴',
      modernOutfit: '略显宽大的蓝白条纹病号服、白色发带、手背贴着留置针胶布'
    }),
    gulan: Object.freeze({
      id: 'gulan', name: '古兰', aliases: ['古兰', '古兰主任', '主任', 'gulan'],
      fantasyRole: '四阶重剑士 · 队长',
      modernRole: '特护课题组首席主任',
      fantasyOutfit: '深灰银纹轻板甲与暗红斗篷',
      modernOutfit: '剪裁利落的白色医师长袍、黑色高领针织衫'
    }),
    aurora: Object.freeze({
      id: 'aurora', name: '奥萝拉', aliases: ['奥萝拉', '护士长', 'aurora'],
      fantasyRole: '二阶圣光牧师',
      modernRole: '特护病区护士长',
      fantasyOutfit: '银白镶蓝边修女牧师袍、金丝圆框眼镜',
      modernOutfit: '白底浅蓝翻领护士长制服、金丝圆框眼镜'
    }),
    isna: Object.freeze({
      id: 'isna', name: '伊丝娜', aliases: ['伊丝娜', '伊丝娜姐', '技师', 'isna'],
      fantasyRole: '三阶斥候',
      modernRole: '地下一层夜间检验技师',
      fantasyOutfit: '深棕贴身皮甲与轻便短披风',
      modernOutfit: '微皱的白色检验科实验服、深棕针织衫'
    })
  });

  var ASSET_MANIFEST = Object.freeze({
    fantasy_bg_tex: 'assets/ui/webp/ui_fantasy_bg_tex.webp',
    fantasy_corner: 'assets/ui/webp/ui_fantasy_corner.webp',
    crystal_normal: 'assets/ui/webp/ui_crystal_normal.webp',
    crystal_cracked: 'assets/ui/webp/ui_crystal_cracked.webp',
    bond_seal: 'assets/ui/webp/ui_bond_seal.webp',
    watch_brass: 'assets/ui/webp/ui_watch_brass.webp',
    watch_jammed: 'assets/ui/webp/ui_watch_jammed.webp',
    watch_tray_bg: 'assets/ui/webp/ui_watch_tray_bg.webp',
    modern_bg_tex: 'assets/ui/webp/ui_modern_bg_tex.webp',
    modern_corner: 'assets/ui/webp/ui_modern_corner.webp',
    modern_bond_lock: 'assets/ui/webp/ui_modern_bond_lock.webp',
    modern_med_vial: 'assets/ui/webp/ui_modern_med_vial.webp',
    modern_clip: 'assets/ui/webp/ui_modern_clip.webp'
  });

  function clamp(num, min, max) {
    var n = Number(num);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function buildInitialWorld() {
    return {
      version: SCHEMA_VERSION,
      realm: REALMS.FANTASY,
      displayRealm: REALMS.FANTASY,
      act: 1,
      loc: 'inn',
      period: '傍晚',
      watch: 'normal',
      nise: {
        bond: LIMITS.BOND_INIT,
        overflowUnlocked: false,
        partnerUnlocked: false,
        fantasyVital: LIMITS.VITAL_MAX,
        modernStable: 58
      },
      clinic: {
        strandingDoses: 0,
        lastMed: 'none',
        gulanAlert: 15,
        archiveChecked: false
      },
      flags: {
        in_modern: false,
        modern_stranding: false,
        stranding_return_ready: false,
        modern_entry_pending: false,
        fantasy_return_pending: false,
        returned_from_modern: false,
        visited_road: false,
        visited_abbey: false,
        m1_done: false,
        m2_done: false,
        m3_done: false,
        m4_done: false,
        ending: null
      }
    };
  }

  /**
   * 幂等存档迁移（v0 / v1 -> v2）：连续执行多次输出严格一致
   * @param {Object} raw 原始存档对象
   */
  function migrateWorld(raw) {
    var base = buildInitialWorld();
    if (!raw || typeof raw !== 'object') return base;

    var realm = raw.realm === REALMS.MODERN ? REALMS.MODERN : REALMS.FANTASY;
    // 兼容 v1 旧档无 displayRealm 字段时以 realm 兜底，避免首次加载皮肤错位
    var displayRealm = (raw.displayRealm === REALMS.MODERN || raw.displayRealm === REALMS.FANTASY)
      ? raw.displayRealm
      : realm;
    var locInfo = LOCATIONS[raw.loc];
    var validLoc = locInfo && locInfo.realm === realm
      ? raw.loc
      : (realm === REALMS.MODERN ? 'ward7' : 'inn');
    var validPeriod = PERIODS.indexOf(raw.period) >= 0 ? raw.period : base.period;
    var validWatch = WATCH_STATES[raw.watch] ? raw.watch : base.watch;

    var rawNise = raw.nise && typeof raw.nise === 'object' ? raw.nise : {};
    var overflowUnlocked = Boolean(rawNise.overflowUnlocked || Number(rawNise.bond) > LIMITS.BOND_SURFACE_MAX);
    var partnerUnlocked = Boolean(rawNise.partnerUnlocked || Number(rawNise.bond) > LIMITS.BOND_OVERFLOW_CAP);
    var maxBond = partnerUnlocked
      ? LIMITS.BOND_HARD_MAX
      : (overflowUnlocked ? LIMITS.BOND_OVERFLOW_CAP : LIMITS.BOND_SURFACE_MAX);

    var rawClinic = raw.clinic && typeof raw.clinic === 'object' ? raw.clinic : {};
    var rawFlags = raw.flags && typeof raw.flags === 'object' ? raw.flags : {};
    var validEndings = ['modern_sky', 'fantasy_hearth', 'dual_resonance'];

    return {
      version: SCHEMA_VERSION,
      realm: realm,
      displayRealm: displayRealm,
      act: clamp(raw.act || 1, 1, 4),
      loc: validLoc,
      period: validPeriod,
      watch: validWatch,
      nise: {
        bond: clamp(rawNise.bond !== undefined ? rawNise.bond : base.nise.bond, LIMITS.BOND_MIN, maxBond),
        overflowUnlocked: overflowUnlocked,
        partnerUnlocked: partnerUnlocked,
        fantasyVital: clamp(rawNise.fantasyVital !== undefined ? rawNise.fantasyVital : base.nise.fantasyVital, LIMITS.VITAL_MIN, LIMITS.VITAL_MAX),
        modernStable: clamp(rawNise.modernStable !== undefined ? rawNise.modernStable : base.nise.modernStable, LIMITS.STABLE_MIN, LIMITS.STABLE_MAX)
      },
      clinic: {
        strandingDoses: Math.max(0, Math.floor(Number(rawClinic.strandingDoses) || 0)),
        lastMed: MED_EFFECTS[rawClinic.lastMed] ? rawClinic.lastMed : 'none',
        gulanAlert: clamp(rawClinic.gulanAlert !== undefined ? rawClinic.gulanAlert : base.clinic.gulanAlert, LIMITS.ALERT_MIN, LIMITS.ALERT_MAX),
        archiveChecked: Boolean(rawClinic.archiveChecked)
      },
      flags: {
        in_modern: realm === REALMS.MODERN,
        modern_stranding: Boolean(rawFlags.modern_stranding && realm === REALMS.MODERN),
        stranding_return_ready: Boolean(
          rawFlags.modern_stranding && realm === REALMS.MODERN &&
          (Math.max(0, Math.floor(Number(rawClinic.strandingDoses) || 0)) >= LIMITS.STRANDING_MIN_DOSES ||
           clamp(rawNise.modernStable !== undefined ? rawNise.modernStable : base.nise.modernStable, LIMITS.STABLE_MIN, LIMITS.STABLE_MAX) >= LIMITS.STRANDING_MIN_STABLE)
        ),
        modern_entry_pending: Boolean(rawFlags.modern_entry_pending && realm === REALMS.MODERN),
        fantasy_return_pending: Boolean(rawFlags.fantasy_return_pending && realm === REALMS.FANTASY),
        returned_from_modern: Boolean(rawFlags.returned_from_modern),
        visited_road: Boolean(rawFlags.visited_road || rawFlags.m1_done || validLoc === 'road'),
        visited_abbey: Boolean(rawFlags.visited_abbey || rawFlags.m2_done || validLoc === 'abbey'),
        m1_done: Boolean(rawFlags.m1_done),
        m2_done: Boolean(rawFlags.m2_done),
        m3_done: Boolean(rawFlags.m3_done),
        m4_done: Boolean(rawFlags.m4_done),
        ending: validEndings.indexOf(rawFlags.ending) >= 0 ? rawFlags.ending : null
      }
    };
  }

  var api = Object.freeze({
    SCHEMA_VERSION: SCHEMA_VERSION,
    REALMS: REALMS,
    LIMITS: LIMITS,
    LOCATIONS: LOCATIONS,
    PERIODS: PERIODS,
    PERIOD_ALIASES: PERIOD_ALIASES,
    WATCH_STATES: WATCH_STATES,
    INTERACT_EFFECTS: INTERACT_EFFECTS,
    INTERACT_ALIASES: INTERACT_ALIASES,
    MED_EFFECTS: MED_EFFECTS,
    MED_ALIASES: MED_ALIASES,
    MILESTONE_ALIASES: MILESTONE_ALIASES,
    CAST_PROFILES: CAST_PROFILES,
    ASSET_MANIFEST: ASSET_MANIFEST,
    clamp: clamp,
    buildInitialWorld: buildInitialWorld,
    migrateWorld: migrateWorld
  });

  root.HOSP_APP_DATA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_parse.js === */
/**
 * @module      hosp_app_parse
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      实现宽进严算中文状态块解析器：严拦未闭合、多块及越权数值篡改，宽容归一化别名并软隔离跨界误填字段，兼管楼层不可变快照注释读写
 * @deps        HOSP_APP_DATA
 * @provides    { parseStatusBlock, extractEmbeddedSnapshot, upsertEmbeddedSnapshot }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  var OPEN_TAG_RE = /<hospStatus>/g;
  var CLOSE_TAG_RE = /<\/hospStatus>/g;
  var BLOCK_RE = /<hospStatus>([\s\S]*?)<\/hospStatus>/;
  var SNAPSHOT_RE = /<!--HOSP:(\{[^\r\n]*?\})-->/;

  // 严算红线：拦截 AI 私自申报好感/体征/警觉数值增减或英文数值作弊属性
  var CHEAT_KEY_RE = /^(好感|好感度|羁绊|羁绊值|依存|依存度|安定|魔力|元气|稳定|稳定度|警觉|警觉度|上限|阶段|bond|vital|stable|alert|delta|value|add)$/i;
  var CHEAT_ATTR_RE = /\b(delta|value|add|bond|vital|stable|alert)\s*=\s*["']?[+-]?\d+/i;

  function _cleanLine(line) {
    return String(line || '').replace(/^```[a-zA-Z]*$/, '').trim();
  }

  function _matchLocation(rawVal) {
    var text = String(rawVal || '').trim();
    if (!text) return null;
    var locKeys = Object.keys(DATA.LOCATIONS);
    for (var i = 0; i < locKeys.length; i++) {
      var loc = DATA.LOCATIONS[locKeys[i]];
      for (var j = 0; j < loc.aliases.length; j++) {
        if (text.indexOf(loc.aliases[j]) >= 0) return loc;
      }
    }
    return null;
  }

  function _matchWatch(rawVal) {
    var text = String(rawVal || '').trim();
    var watchKeys = Object.keys(DATA.WATCH_STATES);
    for (var i = 0; i < watchKeys.length; i++) {
      var item = DATA.WATCH_STATES[watchKeys[i]];
      for (var j = 0; j < item.aliases.length; j++) {
        if (text.indexOf(item.aliases[j]) >= 0) return item.id;
      }
    }
    return null;
  }

  function _matchCastId(rawName) {
    var text = String(rawName || '').trim();
    var ids = Object.keys(DATA.CAST_PROFILES);
    for (var i = 0; i < ids.length; i++) {
      var profile = DATA.CAST_PROFILES[ids[i]];
      if (profile.aliases.indexOf(text) >= 0) return profile.id;
    }
    return null;
  }

  function _parseBoolArchive(rawVal) {
    var text = String(rawVal || '').trim().toLowerCase();
    if (/^(已查|是|true|yes|1|已探查|已翻阅)$/.test(text)) return true;
    if (/^(未查|否|false|no|0|无)$/.test(text)) return false;
    return null;
  }

  function _validateStructure(replyText) {
    var opens = (replyText.match(OPEN_TAG_RE) || []).length;
    var closes = (replyText.match(CLOSE_TAG_RE) || []).length;
    if (opens === 0 && closes === 0) return false;
    if (opens !== closes || opens > 1) {
      throw new Error('HOSP_PARSE_STRUCTURE_ERROR: <hospStatus> 未闭合或单楼多块（open=' + opens + ', close=' + closes + '）');
    }
    return true;
  }

  function _applyField(key, val, currentRealm, patch, diagnostics) {
    if (CHEAT_KEY_RE.test(key) || CHEAT_ATTR_RE.test(key + ':' + val)) {
      throw new Error('HOSP_PARSE_CHEAT_ERROR: 禁止在状态块内直接篡改数值字段「' + key + '」');
    }

    if (key === '时间' || key === '时段') {
      var p = DATA.PERIOD_ALIASES[val];
      if (p) patch.period = p;
      else diagnostics.push('ignored_period:' + val);
      return;
    }
    if (key === '地点' || key === '位置') {
      var loc = _matchLocation(val);
      if (!loc) { diagnostics.push('ignored_loc:' + val); return; }
      // 防止纯西幻期或现代期 AI 误填另一侧地名引发意外串界
      if (currentRealm && loc.realm !== currentRealm) {
        diagnostics.push('cross_realm_loc_ignored:' + loc.id);
        return;
      }
      patch.loc = loc.id;
      return;
    }
    if (key === '怀表') {
      var w = _matchWatch(val);
      if (w) patch.watch = w;
      else diagnostics.push('ignored_watch:' + val);
      return;
    }
    if (key === '互动') {
      var inter = DATA.INTERACT_ALIASES[val];
      if (inter) patch.interact = inter;
      else diagnostics.push('ignored_interact:' + val);
      return;
    }
    if (key === '进度' || key === '节点') {
      var ms = DATA.MILESTONE_ALIASES[val];
      if (ms) patch.milestone = ms;
      else diagnostics.push('ignored_milestone:' + val);
      return;
    }
    if (key === '给药' || key === '用药') {
      if (currentRealm !== DATA.REALMS.MODERN) {
        diagnostics.push('fantasy_med_ignored:' + val);
        return;
      }
      var med = DATA.MED_ALIASES[val];
      if (med) patch.med = med;
      else diagnostics.push('ignored_med:' + val);
      return;
    }
    if (key === '档案') {
      if (currentRealm !== DATA.REALMS.MODERN) {
        diagnostics.push('fantasy_archive_ignored:' + val);
        return;
      }
      var arch = _parseBoolArchive(val);
      if (arch !== null) patch.archiveChecked = arch;
      else diagnostics.push('ignored_archive:' + val);
      return;
    }
    diagnostics.push('ignored_unknown_key:' + key);
  }

  /**
   * 解析 AI 回复末尾的 <hospStatus> 中文状态块（宽进严算，无副作用）
   * @param {string} replyText AI 完整回复文本
   * @param {string} [currentRealm='fantasy'] 当前所处现实层
   */
  function parseStatusBlock(replyText, currentRealm) {
    var text = String(replyText || '');
    var hasBlock = _validateStructure(text);
    if (!hasBlock) {
      return { found: false, patch: null, castNotes: {}, diagnostics: ['no_status_block'] };
    }

    var match = text.match(BLOCK_RE);
    var body = match ? match[1] : '';
    var lines = body.replace(/\r\n/g, '\n').split('\n');
    var patch = {
      period: null,
      loc: null,
      watch: null,
      interact: 'none',
      milestone: 'none',
      med: 'none',
      archiveChecked: null
    };
    var castNotes = {};
    var diagnostics = [];
    var activeCast = null;

    for (var i = 0; i < lines.length; i++) {
      var line = _cleanLine(lines[i]);
      if (!line) continue;

      var headerMatch = line.match(/^【([^】]+)】$/);
      if (headerMatch) {
        activeCast = _matchCastId(headerMatch[1]);
        if (!activeCast) diagnostics.push('ignored_unknown_cast:' + headerMatch[1]);
        else if (!castNotes[activeCast]) castNotes[activeCast] = { thought: '', outfit: '' };
        continue;
      }

      var kv = line.match(/^([^：:]+)[：:]\s*(.*)$/);
      if (!kv) {
        diagnostics.push('ignored_malformed_line:' + line.slice(0, 24));
        continue;
      }
      var key = kv[1].trim();
      var val = kv[2].trim();

      if (activeCast) {
        if (CHEAT_KEY_RE.test(key) || CHEAT_ATTR_RE.test(line)) {
          throw new Error('HOSP_PARSE_CHEAT_ERROR: 禁止在角色块内直接篡改数值字段「' + key + '」');
        }
        if (key === '想法' || key === '心声') {
          // 80 = 心声展示最大字符截断，防长段落撑破状态栏卡片
          castNotes[activeCast].thought = val.slice(0, 80);
        } else if (key === '穿着' || key === '服装') {
          castNotes[activeCast].outfit = val.slice(0, 80);
        } else {
          diagnostics.push('ignored_cast_field:' + activeCast + '.' + key);
        }
        continue;
      }

      _applyField(key, val, currentRealm || DATA.REALMS.FANTASY, patch, diagnostics);
    }

    return {
      found: true,
      patch: patch,
      castNotes: castNotes,
      diagnostics: diagnostics
    };
  }

  /**
   * 从楼层正文提取后台不可变渲染快照 <!--HOSP:{...}-->
   */
  function extractEmbeddedSnapshot(text) {
    var m = String(text || '').match(SNAPSHOT_RE);
    if (!m) return null;
    try {
      return JSON.parse(m[1]);
    } catch (_) {
      return null;
    }
  }

  /**
   * 将后台渲染快照写入或更新至楼层末尾（不破坏正文与状态块）
   */
  function upsertEmbeddedSnapshot(text, snapshot) {
    var raw = String(text || '');
    var tag = '<!--HOSP:' + JSON.stringify(snapshot) + '-->';
    if (SNAPSHOT_RE.test(raw)) return raw.replace(SNAPSHOT_RE, tag);
    return raw.trimEnd() + '\n' + tag;
  }

  var api = Object.freeze({
    parseStatusBlock: parseStatusBlock,
    extractEmbeddedSnapshot: extractEmbeddedSnapshot,
    upsertEmbeddedSnapshot: upsertEmbeddedSnapshot
  });

  root.HOSP_APP_PARSE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_rules.js === */
/**
 * @module      hosp_app_rules
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      实现无副作用纯函数结算引擎，落实妮丝85→100软锁→101..120破表、现代给药逆向跷跷板、滞留单核回归门槛与「换界再切换」双拍锁屏硬红线
 * @deps        HOSP_APP_DATA
 * @provides    { settleTurn, applyLocalAction, calcClinicalBpm, getBondStageLabel }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  function _cloneWorld(world) {
    return DATA.migrateWorld(world);
  }

  function _currentBondCap(nise) {
    if (nise.partnerUnlocked) return DATA.LIMITS.BOND_HARD_MAX;
    if (nise.overflowUnlocked) return DATA.LIMITS.BOND_OVERFLOW_CAP;
    return DATA.LIMITS.BOND_SURFACE_MAX;
  }

  function _applyMedication(nextWorld, medType, diagnostics) {
    if (!medType || medType === 'none') {
      nextWorld.clinic.lastMed = 'none';
      return;
    }
    var effectiveMed = medType;
    // 滞留期内主角尚不知另一侧反噬，若尝试减/停药则按院方规程代签转足量并推高古兰警觉
    if (nextWorld.flags.modern_stranding && (medType === 'reduce' || medType === 'skip')) {
      effectiveMed = 'give';
      nextWorld.clinic.gulanAlert = DATA.clamp(
        nextWorld.clinic.gulanAlert + DATA.LIMITS.STRANDING_OVERRIDE_ALERT,
        DATA.LIMITS.ALERT_MIN,
        DATA.LIMITS.ALERT_MAX
      );
      diagnostics.push('stranding_med_protocol_override');
    }
    var delta = DATA.MED_EFFECTS[effectiveMed] || DATA.MED_EFFECTS.none;
    nextWorld.nise.modernStable = DATA.clamp(
      nextWorld.nise.modernStable + delta.stable,
      DATA.LIMITS.STABLE_MIN,
      DATA.LIMITS.STABLE_MAX
    );
    nextWorld.nise.fantasyVital = DATA.clamp(
      nextWorld.nise.fantasyVital + delta.vital,
      DATA.LIMITS.VITAL_MIN,
      DATA.LIMITS.VITAL_MAX
    );
    nextWorld.clinic.gulanAlert = DATA.clamp(
      nextWorld.clinic.gulanAlert + delta.alert,
      DATA.LIMITS.ALERT_MIN,
      DATA.LIMITS.ALERT_MAX
    );
    nextWorld.clinic.lastMed = effectiveMed;
    if (nextWorld.flags.modern_stranding && effectiveMed === 'give') {
      nextWorld.clinic.strandingDoses += 1;
    }
    if (nextWorld.flags.modern_stranding) {
      nextWorld.flags.stranding_return_ready =
        nextWorld.clinic.strandingDoses >= DATA.LIMITS.STRANDING_MIN_DOSES ||
        nextWorld.nise.modernStable >= DATA.LIMITS.STRANDING_MIN_STABLE;
    }
  }

  function _applyBondMilestone(nextWorld, milestone, diagnostics) {
    if (milestone === 'bond_100') {
      if (nextWorld.nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX && !nextWorld.nise.overflowUnlocked) {
        nextWorld.nise.overflowUnlocked = true;
        nextWorld.nise.bond = DATA.LIMITS.BOND_SURFACE_MAX + 1;
      } else {
        diagnostics.push('bond_100_not_ready');
      }
      return true;
    }
    if (milestone === 'bond_110') {
      if (nextWorld.nise.bond >= DATA.LIMITS.BOND_OVERFLOW_CAP && nextWorld.nise.overflowUnlocked && !nextWorld.nise.partnerUnlocked) {
        nextWorld.nise.partnerUnlocked = true;
        nextWorld.nise.bond = DATA.LIMITS.BOND_OVERFLOW_CAP + 1;
      } else {
        diagnostics.push('bond_110_not_ready');
      }
      return true;
    }
    return false;
  }

  function _applyEndingMilestone(nextWorld, milestone, diagnostics) {
    if (milestone !== 'ending_modern' && milestone !== 'ending_fantasy' && milestone !== 'ending_dual') {
      return false;
    }
    if (nextWorld.act < 4) {
      diagnostics.push('ending_blocked_before_act4');
      return true;
    }
    if (milestone === 'ending_dual') {
      if (nextWorld.nise.bond >= DATA.LIMITS.DUAL_RESONANCE_BOND_MIN) {
        nextWorld.flags.ending = 'dual_resonance';
      } else {
        diagnostics.push('dual_resonance_bond_too_low');
      }
      return true;
    }
    nextWorld.flags.ending = milestone === 'ending_modern' ? 'modern_sky' : 'fantasy_hearth';
    return true;
  }

  function _applyStoryMilestone(nextWorld, beforeRealm, milestone, diagnostics) {
    var shift = { didShift: false, direction: null, riftHint: false };
    if (!milestone || milestone === 'none') return shift;
    if (_applyBondMilestone(nextWorld, milestone, diagnostics)) return shift;
    if (_applyEndingMilestone(nextWorld, milestone, diagnostics)) return shift;

    if (milestone === 'm1_done' && beforeRealm === DATA.REALMS.FANTASY) {
      // 须先实际踏查过雾林古道，防止在旅店干坐一楼抢跑第一幕大戏
      if (!nextWorld.flags.visited_road) {
        diagnostics.push('m1_requires_visited_road');
        return shift;
      }
      nextWorld.flags.m1_done = true;
      if (nextWorld.act < 2) nextWorld.act = 2;
      return shift;
    }

    if (milestone === 'm2_done') {
      // 一幕未完或尚未实地探查白石旧修道院前，严禁提前触发首次换界
      if (beforeRealm !== DATA.REALMS.FANTASY || nextWorld.flags.m2_done ||
          (!nextWorld.flags.m1_done && nextWorld.act < 2) || !nextWorld.flags.visited_abbey) {
        diagnostics.push('m2_done_not_ready');
        return shift;
      }
      nextWorld.flags.m2_done = true;
      nextWorld.flags.in_modern = true;
      nextWorld.flags.modern_stranding = true;
      nextWorld.flags.modern_entry_pending = true;
      nextWorld.flags.stranding_return_ready = false;
      nextWorld.realm = DATA.REALMS.MODERN;
      // 换界再切换硬红线：本楼刚完成换界准备，屏幕与 HUD 仍锁定旧现实层，待下一楼入场再切换
      nextWorld.displayRealm = beforeRealm;
      nextWorld.loc = 'ward7';
      nextWorld.period = '上午';
      nextWorld.watch = 'sync';
      return { didShift: true, direction: 'to_modern', riftHint: true };
    }

    if (milestone === 'stranding_return') {
      var ready = nextWorld.clinic.strandingDoses >= DATA.LIMITS.STRANDING_MIN_DOSES ||
        nextWorld.nise.modernStable >= DATA.LIMITS.STRANDING_MIN_STABLE;
      if (beforeRealm !== DATA.REALMS.MODERN || !nextWorld.flags.modern_stranding || !ready) {
        diagnostics.push('stranding_return_blocked_early');
        return shift;
      }
      nextWorld.flags.modern_stranding = false;
      nextWorld.flags.stranding_return_ready = false;
      nextWorld.flags.modern_entry_pending = false;
      nextWorld.flags.in_modern = false;
      nextWorld.flags.returned_from_modern = true;
      nextWorld.flags.fantasy_return_pending = true;
      nextWorld.act = Math.max(nextWorld.act, 3);
      nextWorld.realm = DATA.REALMS.FANTASY;
      nextWorld.displayRealm = beforeRealm;
      nextWorld.loc = 'road';
      nextWorld.period = '深夜';
      nextWorld.watch = 'jammed';
      return { didShift: true, direction: 'to_fantasy', riftHint: true };
    }

    if (milestone === 'realm_shift') {
      if (!nextWorld.flags.returned_from_modern) {
        diagnostics.push('realm_shift_blocked_before_act3');
        return shift;
      }
      var targetRealm = beforeRealm === DATA.REALMS.FANTASY ? DATA.REALMS.MODERN : DATA.REALMS.FANTASY;
      nextWorld.realm = targetRealm;
      nextWorld.flags.in_modern = targetRealm === DATA.REALMS.MODERN;
      nextWorld.displayRealm = beforeRealm;
      nextWorld.loc = targetRealm === DATA.REALMS.MODERN ? 'ward7' : 'inn';
      nextWorld.watch = targetRealm === DATA.REALMS.FANTASY ? 'jammed' : 'sync';
      return { didShift: true, direction: targetRealm === DATA.REALMS.MODERN ? 'to_modern' : 'to_fantasy', riftHint: true };
    }

    if (milestone === 'm3_done' && nextWorld.act >= 3) {
      nextWorld.flags.m3_done = true;
      return shift;
    }
    if (milestone === 'm4_done' && nextWorld.act >= 3) {
      nextWorld.flags.m4_done = true;
      nextWorld.act = 4;
      return shift;
    }

    diagnostics.push('milestone_skipped:' + milestone);
    return shift;
  }

  /**
   * 临床心率公式（与前端 ICU 示波器同源）
   */
  function calcClinicalBpm(world) {
    var w = world || DATA.buildInitialWorld();
    var base = 62 + Math.round((100 - w.nise.modernStable) * 0.24) + Math.round(w.clinic.gulanAlert * 0.18);
    if (w.nise.bond > DATA.LIMITS.BOND_SURFACE_MAX) {
      base += 12 + Math.round((w.nise.bond - DATA.LIMITS.BOND_SURFACE_MAX) * 0.72);
    }
    return DATA.clamp(base, 58, 128);
  }

  /**
   * 纯沉浸阶段称谓（严禁出现软锁/破表/此界彼界黑话）
   */
  function getBondStageLabel(bond, realm) {
    var isModern = realm === DATA.REALMS.MODERN;
    if (bond >= 111) return isModern ? '生死相托' : '死生同心';
    if (bond > 100) return isModern ? '界线失守' : '越界相守';
    if (bond === 100) return '满弦临界';
    if (bond >= 85) return isModern ? '深度依赖' : '偏爱相依';
    return '试探犹疑';
  }

  /**
   * 无副作用单楼结算引擎：返回 nextWorld 与本楼不可变 renderSnapshot
   * @param {Object} world 轮前世界状态
   * @param {Object} parsed parseStatusBlock 返回值
   */
  function settleTurn(world, parsed) {
    var before = _cloneWorld(world);
    var nextWorld = _cloneWorld(world);
    var diagnostics = [];
    var beforeRealm = before.realm;
    var beforeLoc = before.loc;
    var beforePeriod = before.period;

    // 须先将本楼入场时的展示层对齐为当前真实所在的 beforeRealm（完成上一楼遗留的换界落地切换）
    nextWorld.displayRealm = beforeRealm;
    // 一次性睁眼起手导演包在本楼演完后自动清零卸载，防下楼重复触发
    if (beforeRealm === DATA.REALMS.MODERN && before.flags.modern_entry_pending) {
      nextWorld.flags.modern_entry_pending = false;
    }
    if (beforeRealm === DATA.REALMS.FANTASY && before.flags.fantasy_return_pending) {
      nextWorld.flags.fantasy_return_pending = false;
    }

    var patch = parsed && parsed.patch ? parsed.patch : null;
    if (patch) {
      if (patch.period) nextWorld.period = patch.period;
      if (patch.loc && DATA.LOCATIONS[patch.loc] && DATA.LOCATIONS[patch.loc].realm === beforeRealm) {
        nextWorld.loc = patch.loc;
      }
      if (beforeRealm === DATA.REALMS.FANTASY) {
        if (nextWorld.loc === 'road' || beforeLoc === 'road') nextWorld.flags.visited_road = true;
        if (nextWorld.loc === 'abbey' || beforeLoc === 'abbey') nextWorld.flags.visited_abbey = true;
      }
      if (patch.watch && DATA.WATCH_STATES[patch.watch]) {
        nextWorld.watch = patch.watch;
      }
      if (beforeRealm === DATA.REALMS.MODERN && patch.archiveChecked === true) {
        nextWorld.clinic.archiveChecked = true;
      }

      var bondDelta = DATA.INTERACT_EFFECTS[patch.interact] || 0;
      nextWorld.nise.bond = DATA.clamp(
        nextWorld.nise.bond + bondDelta,
        DATA.LIMITS.BOND_MIN,
        _currentBondCap(nextWorld.nise)
      );

      if (beforeRealm === DATA.REALMS.MODERN) {
        _applyMedication(nextWorld, patch.med, diagnostics);
      } else {
        nextWorld.clinic.lastMed = 'none';
      }
    }

    var shift = patch
      ? _applyStoryMilestone(nextWorld, beforeRealm, patch.milestone, diagnostics)
      : { didShift: false, direction: null, riftHint: false };

    // 换界当楼快照强制锁死 beforeRealm，确保不在旧世界正文末尾提前露出新世界皮肤
    var snapWatch = shift.didShift
      ? (shift.direction === 'to_fantasy' ? 'jammed' : 'sync')
      : nextWorld.watch;
    var severeSeesaw = nextWorld.flags.returned_from_modern &&
      ((beforeRealm === DATA.REALMS.FANTASY && nextWorld.nise.fantasyVital <= 45) ||
       (beforeRealm === DATA.REALMS.MODERN && (nextWorld.nise.bond > 100 || nextWorld.clinic.gulanAlert >= DATA.LIMITS.GULAN_ALERT_CRITICAL)));

    var renderSnapshot = {
      v: DATA.SCHEMA_VERSION,
      r: beforeRealm,
      a: shift.didShift ? before.act : nextWorld.act,
      loc: shift.didShift ? beforeLoc : nextWorld.loc,
      p: shift.didShift ? beforePeriod : nextWorld.period,
      b: nextWorld.nise.bond,
      vt: nextWorld.nise.fantasyVital,
      st: nextWorld.nise.modernStable,
      ga: nextWorld.clinic.gulanAlert,
      w: snapWatch,
      m: beforeRealm === DATA.REALMS.MODERN ? nextWorld.clinic.lastMed : 'none',
      rf: (shift.riftHint || severeSeesaw) ? 1 : 0
    };

    return {
      nextWorld: nextWorld,
      renderSnapshot: renderSnapshot,
      didShift: shift.didShift,
      diagnostics: diagnostics
    };
  }

  /**
   * 独立怀表抽屉的结构化动作胶囊直通结算（无副作用，按 displayRealm 鉴权防串界）
   */
  function applyLocalAction(world, action) {
    var nextWorld = _cloneWorld(world);
    var actType = action && typeof action.type === 'string' ? action.type : '';
    var viewRealm = nextWorld.displayRealm;
    var diagnostics = [];

    // 若正处于换界当楼刚落盘、下一楼尚未入场的过渡拍，禁止执行需落地的实体业务操作（上发条检视除外）
    var isPendingShift = nextWorld.realm !== nextWorld.displayRealm;

    if (actType === 'watch_wind') {
      nextWorld.watch = nextWorld.watch === 'jammed' ? 'normal' : 'sync';
      return {
        ok: true,
        nextWorld: nextWorld,
        toast: '表冠拧紧，右下缘那道月牙旧磕痕在指腹下微温。',
        diagnostics: diagnostics
      };
    }

    if (isPendingShift) {
      return {
        ok: false,
        nextWorld: nextWorld,
        reason: 'pending_realm_transition',
        toast: '眼下气息未定，先缓一口气再看。',
        diagnostics: ['blocked_during_pending_shift']
      };
    }

    if (actType === 'care_cloak') {
      if (viewRealm !== DATA.REALMS.FANTASY) {
        return { ok: false, nextWorld: nextWorld, reason: 'realm_mismatch', toast: '', diagnostics: ['realm_mismatch'] };
      }
      nextWorld.nise.bond = DATA.clamp(nextWorld.nise.bond + 1, DATA.LIMITS.BOND_MIN, _currentBondCap(nextWorld.nise));
      return {
        ok: true,
        nextWorld: nextWorld,
        toast: '已替妮丝拢紧斗篷：兄妹羁绊上升（当前 ' + nextWorld.nise.bond + ' / 100）。',
        diagnostics: diagnostics
      };
    }

    if (actType === 'med_give' || actType === 'med_skip') {
      if (viewRealm !== DATA.REALMS.MODERN) {
        return { ok: false, nextWorld: nextWorld, reason: 'realm_mismatch', toast: '', diagnostics: ['realm_mismatch'] };
      }
      _applyMedication(nextWorld, actType === 'med_give' ? 'give' : 'skip', diagnostics);
      var msg = nextWorld.clinic.lastMed === 'give'
        ? (diagnostics.indexOf('stranding_med_protocol_override') >= 0
          ? '课题组规程已自动复核代签：本轮按嘱完成给药，主治督导警觉上升。'
          : '已登记按嘱给药：临床指标回稳，主治督导警觉下降。')
        : '已暂缓本次给药：临床指标波动，主治督导警觉上升。';
      return { ok: true, nextWorld: nextWorld, toast: msg, diagnostics: diagnostics };
    }

    return { ok: false, nextWorld: nextWorld, reason: 'unknown_action', toast: '', diagnostics: ['unknown_action'] };
  }

  var api = Object.freeze({
    settleTurn: settleTurn,
    applyLocalAction: applyLocalAction,
    calcClinicalBpm: calcClinicalBpm,
    getBondStageLabel: getBondStageLabel
  });

  root.HOSP_APP_RULES = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_worldbook.js === */
/**
 * @module      hosp_app_worldbook
 * @updated     2026-12-12 10:12
 * @status      active
 * @reason      实现动态反向注入世界书挂载同步器，按worldFlags与破表好感区间精准挂载/回档卸载，并在用户绑定自定义世界书时以scan_depth=4安全回退注入
 * @deps        HOSP_APP_DATA
 * @provides    { SCAN_DEPTH_FALLBACK, evaluatePackActive, selectActivePacks, collectFallbackInjection, syncChatWorldbook }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  // 4 = 规范02 第2.3.4条规定的自定义世界书回退关键词扫描深度
  var SCAN_DEPTH_FALLBACK = 4;

  function _resolveFlag(world, flagName) {
    if (flagName === 'in_modern') return world.realm === DATA.REALMS.MODERN;
    return Boolean(world.flags && world.flags[flagName]);
  }

  function _matchFlagList(world, flagList) {
    for (var i = 0; i < flagList.length; i++) {
      var token = String(flagList[i] || '');
      var negate = token.charAt(0) === '!';
      var name = negate ? token.slice(1) : token;
      var actual = _resolveFlag(world, name);
      if (negate ? actual : !actual) return false;
    }
    return true;
  }

  /**
   * 判定单个 preinjected-worldbook 包在当前世界状态下是否应激活
   * @param {Object} pack 预注入包声明
   * @param {Object} world 当前状态
   */
  function evaluatePackActive(pack, world) {
    if (!pack || !world) return false;
    if (pack.requiredFlag && !_resolveFlag(world, pack.requiredFlag)) return false;
    if (Array.isArray(pack.worldFlags) && pack.worldFlags.length && !_matchFlagList(world, pack.worldFlags)) {
      return false;
    }
    var bond = world.nise ? Number(world.nise.bond) : DATA.LIMITS.BOND_INIT;
    if (typeof pack.minAffection === 'number' && bond < pack.minAffection) return false;
    if (typeof pack.maxAffection === 'number' && bond > pack.maxAffection) return false;
    return true;
  }

  /**
   * 从全量预注入包中筛选激活与待卸载列表
   */
  function selectActivePacks(world, packs) {
    var list = Array.isArray(packs) ? packs : [];
    var activePacks = [];
    var inactivePackIds = [];
    for (var i = 0; i < list.length; i++) {
      if (evaluatePackActive(list[i], world)) activePacks.push(list[i]);
      else inactivePackIds.push(list[i].id);
    }
    return { activePacks: activePacks, inactivePackIds: inactivePackIds };
  }

  function _matchesRecentText(keys, corpus) {
    if (!Array.isArray(keys) || !keys.length) return false;
    var hay = String(corpus || '').toLowerCase();
    for (var i = 0; i < keys.length; i++) {
      var kw = String(keys[i] || '').trim().toLowerCase();
      if (kw && hay.indexOf(kw) >= 0) return true;
    }
    return false;
  }

  /**
   * 宿主绑定自定义世界书或无写入权限时的安全回退拼接（不覆写用户书）
   * @param {Object} world 当前状态
   * @param {Array<Object>} packs 全部预注入包
   * @param {Array<string>} recentMessages 最近若干楼文本
   */
  function collectFallbackInjection(world, packs, recentMessages) {
    var selected = selectActivePacks(world, packs);
    var tail = Array.isArray(recentMessages) ? recentMessages.slice(-SCAN_DEPTH_FALLBACK) : [];
    var corpus = tail.join('\n');
    var chunks = [];

    for (var i = 0; i < selected.activePacks.length; i++) {
      var entries = selected.activePacks[i].entries || [];
      for (var j = 0; j < entries.length; j++) {
        var entry = entries[j];
        var isConst = entry.strategy && entry.strategy.type === 'constant';
        var keys = entry.strategy && Array.isArray(entry.strategy.keys) ? entry.strategy.keys : [];
        if (isConst || _matchesRecentText(keys, corpus)) {
          chunks.push(entry.content);
        }
      }
    }

    return {
      activePackIds: selected.activePacks.map(function (p) { return p.id; }),
      fallbackText: chunks.join('\n\n')
    };
  }

  /**
   * 同步当前聊天世界书（支持自动卸载旧界条目及用户自定义书安全降级）
   * @param {Object} world 当前状态
   * @param {Array<Object>} packs 预注入世界书包列表
   * @param {Object} [hostApi] { isUserCustomBook, getEntries, replaceEntries }
   * @param {Array<string>} [recentMessages] 最近消息（供降级扫描）
   */
  function syncChatWorldbook(world, packs, hostApi, recentMessages) {
    var selected = selectActivePacks(world, packs);
    var activePackIds = selected.activePacks.map(function (p) { return p.id; });
    var canWrite = Boolean(
      hostApi &&
      typeof hostApi.getEntries === 'function' &&
      typeof hostApi.replaceEntries === 'function' &&
      !(typeof hostApi.isUserCustomBook === 'function' && hostApi.isUserCustomBook())
    );

    if (!canWrite) {
      var fb = collectFallbackInjection(world, packs, recentMessages);
      return {
        mode: 'fallback',
        mountedCount: 0,
        removedCount: 0,
        activePackIds: activePackIds,
        fallbackText: fb.fallbackText
      };
    }

    var existing = hostApi.getEntries() || [];
    var preserved = [];
    var prevHospCount = 0;
    for (var i = 0; i < existing.length; i++) {
      var item = existing[i];
      if (item && item.extra && item.extra.hosp_preinjected_id) {
        prevHospCount += 1;
      } else {
        preserved.push(item);
      }
    }

    var nextManaged = [];
    for (var p = 0; p < selected.activePacks.length; p++) {
      var packEntries = selected.activePacks[p].entries || [];
      for (var e = 0; e < packEntries.length; e++) {
        nextManaged.push(packEntries[e]);
      }
    }

    hostApi.replaceEntries(preserved.concat(nextManaged));
    return {
      mode: 'chat_worldbook',
      mountedCount: nextManaged.length,
      removedCount: Math.max(0, prevHospCount - nextManaged.length),
      activePackIds: activePackIds,
      fallbackText: ''
    };
  }

  var api = Object.freeze({
    SCAN_DEPTH_FALLBACK: SCAN_DEPTH_FALLBACK,
    evaluatePackActive: evaluatePackActive,
    selectActivePacks: selectActivePacks,
    collectFallbackInjection: collectFallbackInjection,
    syncChatWorldbook: syncChatWorldbook
  });

  root.HOSP_APP_WORLDBOOK = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_ledger.js === */
/**
 * @module      hosp_app_ledger
 * @updated     2026-12-12 10:12
 * @status      active
 * @reason      实现depth=0近端动态台账生成器，严守「上故事纯人话零代码、下速查按当前现实层折叠」及粉红大象纯西幻零剧透铁律
 * @deps        HOSP_APP_DATA
 * @provides    { buildLedger, describeFantasyVital, describeModernStable, describeGulanAlert }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  function describeFantasyVital(vital) {
    if (vital <= 45) return '气息骤寒，魔力回路枯竭滞涩，面色泛白却仍强撑嘴硬';
    if (vital <= 72) return '精力略显倦怠，魔力流转偶有微滞';
    return '精神充沛，魔力温润顺畅';
  }

  function describeModernStable(stable) {
    if (stable <= 35) return '体征明显滑坡，神经阵痛与低热风险走高，监护仪心率偏快';
    if (stable >= 74) return '临床指标显著回稳，面色稍见血色，呼吸平稳';
    return '体征维持在观察基线内，偶有疲倦与夜间失眠';
  }

  function describeGulanAlert(alert) {
    if (alert >= DATA.LIMITS.GULAN_ALERT_CRITICAL) return '高度警觉，已起草撤换管床权与紧急阻断会诊预案';
    if (alert >= 45) return '明显起疑，密切盯防七号床排班与药单核对';
    return '按常规课题组纪律冷面抽查';
  }

  function _describeBondTone(nise, isModern) {
    if (nise.partnerUnlocked) return isModern ? '生死相托的私密伴侣（人前维持兄妹体面，独处毫无设防）' : '死生同心的私密伴侣（人前仍守分寸，独处彼此托付）';
    if (nise.overflowUnlocked) return '兄妹窗户纸已破，人前克制、独处时藏不住滚烫试探与偏爱';
    if (nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX) return '情意蓄至满弦，只差独处关头捅破最后一层纸';
    return isModern ? '彼此相依的收养兄妹，她怕拖累你而强装乖巧' : '相依为命的收养兄妹，嘴硬好强又事事护着你';
  }

  function _listFantasyMilestones(world) {
    var items = ['无'];
    if (world.act === 1 && world.flags.visited_road && !world.flags.m1_done) items.push('初探交心');
    if (world.act >= 2 && world.flags.m1_done && world.flags.visited_abbey && !world.flags.m2_done) items.push('钟楼归来');
    if (world.flags.returned_from_modern) {
      items.push('梦醒切换');
      if (!world.flags.m3_done) items.push('痛点独处');
      if (world.flags.m3_done && !world.flags.m4_done) items.push('大限临界');
    }
    if (world.nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX && !world.nise.overflowUnlocked) items.push('破窗越界');
    if (world.nise.bond >= DATA.LIMITS.BOND_OVERFLOW_CAP && world.nise.overflowUnlocked && !world.nise.partnerUnlocked) items.push('死生定情');
    if (world.act === 4) {
      items.push('结局西幻');
      if (world.nise.bond >= DATA.LIMITS.DUAL_RESONANCE_BOND_MIN) items.push('结局同调');
    }
    return items.join(' / ');
  }

  function _listModernMilestones(world) {
    var items = ['无'];
    if (world.flags.modern_stranding) {
      var ready = world.clinic.strandingDoses >= DATA.LIMITS.STRANDING_MIN_DOSES ||
        world.nise.modernStable >= DATA.LIMITS.STRANDING_MIN_STABLE;
      if (ready) items.push('怀表卡停回归');
    } else if (world.flags.returned_from_modern) {
      items.push('梦醒切换');
      if (!world.flags.m3_done) items.push('痛点独处');
      if (world.flags.m3_done && !world.flags.m4_done) items.push('大限临界');
    }
    if (world.nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX && !world.nise.overflowUnlocked) items.push('破窗越界');
    if (world.nise.bond >= DATA.LIMITS.BOND_OVERFLOW_CAP && world.nise.overflowUnlocked && !world.nise.partnerUnlocked) items.push('死生定情');
    if (world.act === 4) {
      items.push('结局现代');
      if (world.nise.bond >= DATA.LIMITS.DUAL_RESONANCE_BOND_MIN) items.push('结局同调');
    }
    return items.join(' / ');
  }

  function _buildFantasyUpper(world) {
    var loc = DATA.LOCATIONS[world.loc] || DATA.LOCATIONS.inn;
    var watchLabel = (DATA.WATCH_STATES[world.watch] || DATA.WATCH_STATES.normal).label;
    var lines = [
      '【当下现场】',
      '时间与地点：' + world.period + '，身处' + loc.label + '。',
      '同行人物：妮丝（与你同行）、古兰、奥萝拉、伊丝娜（按当下自然在场情况互动，勿排队汇报）。',
      '妮丝近况：' + describeFantasyVital(world.nise.fantasyVital) + '；与你的关系处于' + _describeBondTone(world.nise, false) + '。',
      '随身旧黄铜怀表：目前' + watchLabel + '（挂于妮丝腰间读秒，表盖右下缘带月牙旧磕痕）。'
    ];
    if (world.flags.returned_from_modern) {
      lines.push('当下处境：妮丝近来无端偶发深寒与魔力跌落，圣光查不出伤源，小队正沿北境探寻解厄之法。');
    } else if (!world.flags.visited_road) {
      lines.push('当下目标：盘缠与法术触媒渐紧，可先在驿镇歇脚打听老采药人异闻，或揭下白石旧修道院悬赏入雾林古道前哨探查。');
    } else if (!world.flags.m1_done) {
      lines.push('当下目标：已探查雾林古道外围与古钟异响，待回营或回驿镇入夜休整，盘点明日破雾入修道院之策。');
    } else if (!world.flags.visited_abbey) {
      lines.push('当下目标：深入白石旧修道院，循书库残卷《白石守夜录》与回廊线索登顶残破钟楼，查清古钟自鸣根源。');
    } else {
      lines.push('当下目标：白石旧修道院探查已成，携凭证返回灰鹿旅店领赏庆功、围炉休整。');
    }
    return lines.join('\n');
  }

  function _buildModernUpper(world) {
    var loc = DATA.LOCATIONS[world.loc] || DATA.LOCATIONS.ward7;
    var watchLabel = (DATA.WATCH_STATES[world.watch] || DATA.WATCH_STATES.normal).label;
    var lines = [
      '【当下现场】',
      '时间与地点：' + world.period + '，身处' + loc.label + '。',
      '在院相关人员：七号床患者妮丝、课题组古兰主任、病区护士长奥萝拉、地下一层夜班技师伊丝娜。',
      '七号床近况：' + describeModernStable(world.nise.modernStable) + '；兄妹关系处于' + _describeBondTone(world.nise, true) + '。',
      '课题组督导态势：古兰主任目前' + describeGulanAlert(world.clinic.gulanAlert) + '。',
      '枕边旧黄铜怀表：目前' + watchLabel + '（收在妮丝枕下听声入睡，表盖右下缘带月牙旧磕痕）。'
    ];
    if (world.flags.modern_stranding) {
      lines.push('疗程进度：首轮靶向药物观察周期推进中（已完成 ' + world.clinic.strandingDoses + ' 轮常规给药观察），院内无人知晓任何异界之事。');
    } else {
      lines.push('封存档案状态：' + (world.clinic.archiveChecked ? '已借道探查地下一层封存病历库，两套互不击穿的线索悬而未决。' : '地下一层封存病历库尚未探查。'));
    }
    return lines.join('\n');
  }

  /**
   * 生成 depth: 0 动态台账（严格分区：上半区纯中文人话零代码，下半区按现实层折叠速查）
   * @param {Object} world 当前状态（以 world.realm 决定下一轮上下文）
   */
  function buildLedger(world) {
    var w = DATA.migrateWorld(world);
    var isModern = w.realm === DATA.REALMS.MODERN;
    var upper = isModern ? _buildModernUpper(w) : _buildFantasyUpper(w);

    var lowerLines = [
      '【期末状态块速查（仅在写完正文后按已发生事实选填，严禁看表凑戏或自行填写任何数字）】',
      '时间：清晨 / 上午 / 午后 / 傍晚 / 深夜',
      isModern
        ? '地点：第七特护病房 / 课题组办公室 / 地下一层档案室'
        : '地点：灰鹿旅店 / 雾林古道 / 白石旧修道院',
      '怀表：走针平稳 / 表壳微温 / 指针卡停',
      '互动：暖心 / 打趣 / 亲密 / 疏远 / 无'
    ];

    if (isModern) {
      lowerLines.push('给药：未给药 / 足量 / 减量 / 停药');
      lowerLines.push('档案：未查 / 已查');
      lowerLines.push('进度：' + _listModernMilestones(w));
    } else {
      lowerLines.push('进度：' + _listFantasyMilestones(w));
    }
    lowerLines.push('人物短记：每楼附写【妮丝】想法与穿着；其余在场同伴仅当楼实际出场互动时附写。');

    return upper + '\n---\n' + lowerLines.join('\n');
  }

  var api = Object.freeze({
    buildLedger: buildLedger,
    describeFantasyVital: describeFantasyVital,
    describeModernStable: describeModernStable,
    describeGulanAlert: describeGulanAlert
  });

  root.HOSP_APP_LEDGER = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_adapter.js === */
/**
 * @module      hosp_app_adapter
 * @updated     2026-12-12 10:12
 * @status      active
 * @reason      实现酒馆事件钩子与事务协调器，贯通生成前世界书/台账同步、收楼原子结算、重roll/删楼回滚、胶囊直通与热插拔先stop后挂载生命周期
 * @deps        HOSP_CORE_STORE, HOSP_APP_DATA, HOSP_APP_PARSE, HOSP_APP_RULES, HOSP_APP_WORLDBOOK, HOSP_APP_LEDGER
 * @provides    { createAdapter, installGlobalAdapter }
 */
(function (root) {
  'use strict';

  var STORE = root.HOSP_CORE_STORE || (typeof require === 'function' ? require('../core/hosp_core_store.js') : null);
  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);
  var PARSE = root.HOSP_APP_PARSE || (typeof require === 'function' ? require('./hosp_app_parse.js') : null);
  var RULES = root.HOSP_APP_RULES || (typeof require === 'function' ? require('./hosp_app_rules.js') : null);
  var WORLDBOOK = root.HOSP_APP_WORLDBOOK || (typeof require === 'function' ? require('./hosp_app_worldbook.js') : null);
  var LEDGER = root.HOSP_APP_LEDGER || (typeof require === 'function' ? require('./hosp_app_ledger.js') : null);

  /**
   * 创建宿主协调器实例（兼顾 TT 酒馆真机桥接与无头 Node 自动化测试）
   * @param {Object} options { storage, preinjectedPacks, host }
   */
  function createAdapter(options) {
    var opts = options || {};
    var packs = Array.isArray(opts.preinjectedPacks) ? opts.preinjectedPacks : [];
    var host = opts.host || {};
    var store = STORE.createStore({
      initialFactory: DATA.buildInitialWorld,
      migrateFn: DATA.migrateWorld,
      storage: opts.storage
    });

    var activeChatId = 'default';
    var listeners = [];
    var unbindFns = [];
    var stopped = false;

    function _emit(chatId, eventType, extra) {
      var view = getDisplayState(chatId);
      for (var i = 0; i < listeners.length; i++) {
        try {
          listeners[i](view, eventType, extra || null);
        } catch (_) {
          // 单个前端监听异常不得阻断中控主数据流
        }
      }
    }

    /**
     * 供前端 HUD 读取的只读展示视图（严格锁定 displayRealm，杜绝换界当楼提前穿帮）
     */
    function getDisplayState(chatId) {
      var cid = chatId || activeChatId;
      var w = store.getState(cid);
      var viewRealm = w.displayRealm;
      return Object.freeze({
        chatId: cid,
        displayRealm: viewRealm,
        pendingShift: w.realm !== w.displayRealm,
        act: w.act,
        loc: w.loc,
        period: w.period,
        watch: w.watch,
        bond: w.nise.bond,
        stageLabel: RULES.getBondStageLabel(w.nise.bond, viewRealm),
        fantasyVital: w.nise.fantasyVital,
        modernStable: w.nise.modernStable,
        gulanAlert: w.clinic.gulanAlert,
        bpm: RULES.calcClinicalBpm(w),
        lastMed: w.clinic.lastMed,
        archiveChecked: w.clinic.archiveChecked
      });
    }

    function getRawState(chatId) {
      return store.getState(chatId || activeChatId);
    }

    function subscribe(fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.push(fn);
      return function () {
        var idx = listeners.indexOf(fn);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    }

    /**
     * 生成前钩子：同步动态世界书 + 生成 depth=0 台账（必要时拼入自定义书降级条目）
     */
    function onBeforeGenerate(chatId, recentMessages) {
      var cid = chatId || activeChatId;
      activeChatId = cid;
      var world = store.getState(cid);
      var wbResult = WORLDBOOK.syncChatWorldbook(world, packs, host.worldbook, recentMessages);
      var ledgerText = LEDGER.buildLedger(world);
      var promptPayload = wbResult.fallbackText
        ? wbResult.fallbackText + '\n\n' + ledgerText
        : ledgerText;

      if (typeof host.injectPrompt === 'function') {
        host.injectPrompt('hosp_ledger', promptPayload, { position: 'in_chat', depth: 0, role: 'system' });
      }
      return {
        world: world,
        worldbook: wbResult,
        ledger: ledgerText,
        promptPayload: promptPayload
      };
    }

    /**
     * 收到 AI 回复后的原子结算事务：解析失败或存储写入失败时原状态与检查点分毫不改
     */
    function onMessageReceived(chatId, messageIndex, replyText) {
      var cid = chatId || activeChatId;
      activeChatId = cid;
      var before = store.getState(cid);
      var parsed;
      try {
        parsed = PARSE.parseStatusBlock(replyText, before.realm);
      } catch (err) {
        return {
          ok: false,
          error: err.message || String(err),
          world: before,
          updatedText: replyText,
          diagnostics: ['parse_rejected']
        };
      }

      var settled = RULES.settleTurn(before, parsed);
      var committed;
      try {
        committed = store.commitTurn(cid, messageIndex, settled.nextWorld, {
          didShift: settled.didShift,
          renderRealm: settled.renderSnapshot.r
        });
      } catch (storeErr) {
        return {
          ok: false,
          error: storeErr.message || String(storeErr),
          world: store.getState(cid),
          updatedText: replyText,
          diagnostics: ['commit_failed_atomic_preserved']
        };
      }

      var wbResult = WORLDBOOK.syncChatWorldbook(committed, packs, host.worldbook, [replyText]);
      var updatedText = parsed.found
        ? PARSE.upsertEmbeddedSnapshot(replyText, settled.renderSnapshot)
        : replyText;

      if (typeof host.updateMessageText === 'function' && updatedText !== replyText) {
        host.updateMessageText(messageIndex, updatedText);
      }

      _emit(cid, 'turn_committed', { messageIndex: messageIndex, didShift: settled.didShift });
      return {
        ok: true,
        world: committed,
        renderSnapshot: settled.renderSnapshot,
        didShift: settled.didShift,
        updatedText: updatedText,
        worldbook: wbResult,
        diagnostics: (parsed.diagnostics || []).concat(settled.diagnostics || [])
      };
    }

    /**
     * 重生成（Swipe）或编辑某楼：先无损回滚到 messageIndex - 1，再按新文本重新结算
     */
    function onSwipeOrEdit(chatId, messageIndex, newReplyText) {
      var cid = chatId || activeChatId;
      store.rollbackTo(cid, Number(messageIndex) - 1);
      return onMessageReceived(cid, messageIndex, newReplyText);
    }

    /**
     * 删除尾部楼层：回滚至最新保留楼层并立即同步卸载未达标世界书
     */
    function onMessageDeleted(chatId, remainingLastIndex) {
      var cid = chatId || activeChatId;
      activeChatId = cid;
      var restored = store.rollbackTo(cid, remainingLastIndex);
      var wbResult = WORLDBOOK.syncChatWorldbook(restored, packs, host.worldbook, []);
      _emit(cid, 'rolled_back', { remainingLastIndex: remainingLastIndex });
      return { ok: true, world: restored, worldbook: wbResult };
    }

    /**
     * 切换聊天会话：隔离载入目标会话存档并同步世界书
     */
    function onChatChanged(newChatId) {
      activeChatId = String(newChatId || 'default');
      var loaded = store.load(activeChatId);
      var wbResult = WORLDBOOK.syncChatWorldbook(loaded, packs, host.worldbook, []);
      _emit(activeChatId, 'chat_changed', null);
      return { ok: true, world: loaded, worldbook: wbResult };
    }

    /**
     * 前端怀表胶囊结构化动作直通引擎（零自然语言正则猜词）
     */
    function runLocalAction(chatId, action) {
      var cid = chatId || activeChatId;
      var before = store.getState(cid);
      var res = RULES.applyLocalAction(before, action);
      if (!res.ok) {
        return { ok: false, reason: res.reason, toast: res.toast || '', world: before };
      }
      var committed = store.saveState(cid, res.nextWorld);
      _emit(cid, 'local_action', { action: action, toast: res.toast });
      return { ok: true, toast: res.toast, world: committed, diagnostics: res.diagnostics };
    }

    function mount(eventBus) {
      if (stopped) return;
      if (!eventBus || typeof eventBus.on !== 'function') return;
      var bind = function (evt, handler) {
        eventBus.on(evt, handler);
        unbindFns.push(function () {
          if (typeof eventBus.off === 'function') eventBus.off(evt, handler);
        });
      };
      bind('GENERATION_STARTED', function (ctx) {
        onBeforeGenerate(ctx && ctx.chatId, ctx && ctx.recentMessages);
      });
      bind('MESSAGE_RECEIVED', function (ctx) {
        if (ctx) onMessageReceived(ctx.chatId, ctx.messageIndex, ctx.text);
      });
      bind('MESSAGE_SWIPED', function (ctx) {
        if (ctx) onSwipeOrEdit(ctx.chatId, ctx.messageIndex, ctx.text);
      });
      bind('MESSAGE_EDITED', function (ctx) {
        if (ctx) onSwipeOrEdit(ctx.chatId, ctx.messageIndex, ctx.text);
      });
      bind('MESSAGE_DELETED', function (ctx) {
        if (ctx) onMessageDeleted(ctx.chatId, ctx.remainingLastIndex);
      });
      bind('CHAT_CHANGED', function (ctx) {
        onChatChanged(ctx && ctx.chatId);
      });
    }

    function stop() {
      stopped = true;
      for (var i = 0; i < unbindFns.length; i++) {
        try { unbindFns[i](); } catch (_) {}
      }
      unbindFns = [];
      listeners = [];
    }

    return Object.freeze({
      getDisplayState: getDisplayState,
      getRawState: getRawState,
      listCheckpoints: function (cid) { return store.listCheckpoints(cid || activeChatId); },
      subscribe: subscribe,
      onBeforeGenerate: onBeforeGenerate,
      onMessageReceived: onMessageReceived,
      onSwipeOrEdit: onSwipeOrEdit,
      onMessageDeleted: onMessageDeleted,
      onChatChanged: onChatChanged,
      runLocalAction: runLocalAction,
      mount: mount,
      stop: stop
    });
  }

  /**
   * 热插拔全局安装器：先调用旧实例 stop() 清理监听，再挂载新实例（严禁顶层 return 死锁）
   */
  function installGlobalAdapter(options, eventBus) {
    if (root.HOSP_ACTIVE_ADAPTER && typeof root.HOSP_ACTIVE_ADAPTER.stop === 'function') {
      root.HOSP_ACTIVE_ADAPTER.stop();
    }
    var instance = createAdapter(options);
    if (eventBus) instance.mount(eventBus);
    root.HOSP_ACTIVE_ADAPTER = instance;
    return instance;
  }

  var api = Object.freeze({
    createAdapter: createAdapter,
    installGlobalAdapter: installGlobalAdapter
  });

  root.HOSP_APP_ADAPTER = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === MODULE: src/app/hosp_app_hud.js === */
/**
 * @module      hosp_app_hud
 * @updated     2026-12-12 10:20
 * @status      active
 * @reason      实现独立怀表托盘与胶囊交互视图及楼层内嵌13件WebP状态卡片动态活化器，落实先stop后挂载热插拔、全量DOM判空、胶囊直通与换界再切换防穿帮
 * @deps        HOSP_APP_DATA, HOSP_APP_ADAPTER
 * @provides    { buildWatchMarkup, buildCardMarkup, hydrateCardElement, mountHud, resolveAssetSrc }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);
  var ADAPTER_MOD = root.HOSP_APP_ADAPTER || (typeof require === 'function' ? require('./hosp_app_adapter.js') : null);

  var STYLE_ID = 'hosp-hud-style';
  var DOCK_ID = 'hosp-watch-dock';

  function _esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 四级降级解析 13 件 WebP 资产路径（优先离线内嵌 Base64，其次本地/CDN 路径）
   * @param {string} key 资产键名
   * @param {Object} [assets] 运行时内嵌表
   * @param {string} [cdnBase] 远程图链前缀
   */
  function resolveAssetSrc(key, assets, cdnBase) {
    if (assets && typeof assets[key] === 'string' && assets[key]) return assets[key];
    var rel = DATA && DATA.ASSET_MANIFEST ? DATA.ASSET_MANIFEST[key] : '';
    if (!rel) return '';
    if (cdnBase) return String(cdnBase).replace(/\/+$/, '') + '/' + rel;
    return rel;
  }

  function _watchStateText(watchId) {
    if (watchId === 'jammed') return '表镜细裂 · 指针卡停';
    if (watchId === 'sync') return '表壳微温';
    return '走针平稳';
  }

  function _stageLabel(bond, isModern) {
    if (bond >= 111) return isModern ? '生死相托' : '死生同心';
    if (bond > 100) return isModern ? '界线失守' : '越界相守';
    if (bond === 100) return '满弦临界';
    if (bond >= 85) return isModern ? '深度依赖' : '偏爱相依';
    return '试探犹疑';
  }

  function _calcBpmFromSnap(snap) {
    var st = Number(snap.st != null ? snap.st : 60);
    var ga = Number(snap.ga != null ? snap.ga : 15);
    var b = Number(snap.b != null ? snap.b : 85);
    var base = 62 + Math.round((100 - st) * 0.24) + Math.round(ga * 0.18);
    if (b > 100) base += 12 + Math.round((b - 100) * 0.72);
    return DATA.clamp(base, 58, 128);
  }

  /**
   * 纯函数生成独立黄铜怀表托盘 HTML（严守 displayRealm 与纯沉浸零剧透文案，零手动切界按钮）
   */
  function buildWatchMarkup(displayState, assets, cdnBase, expanded, toast) {
    var ds = displayState || {};
    var isModern = ds.displayRealm === DATA.REALMS.MODERN;
    var watchId = ds.watch || 'normal';
    var trayBg = resolveAssetSrc('watch_tray_bg', assets, cdnBase);
    var watchOk = resolveAssetSrc('watch_brass', assets, cdnBase);
    var watchJam = resolveAssetSrc('watch_jammed', assets, cdnBase);

    var note = isModern
      ? '收在妮丝枕下听声入睡 · 表盖右下缘有一道月牙旧磕痕'
      : '挂于妮丝腰间读秒 · 表盖右下缘有一道月牙旧磕痕';
    var clue = watchId === 'jammed'
      ? '表镜斜着裂出一道细纹，上沿凝着冷霜，秒针死死卡在原地微微打颤。'
      : (isModern
        ? '表盖右下缘有一道月牙旧磕痕，妮丝夜里睡不着时总要把表贴在枕边听秒针走动。'
        : '表盖右下缘有一道月牙旧磕痕，发条上满后，走针每秒一跳。');

    var capsules = ds.pendingShift
      ? [{ type: 'watch_wind', label: '替怀表上发条' }]
      : (isModern
        ? [
          { type: 'med_give', label: '按嘱给药' },
          { type: 'med_skip', label: '暂缓给药' },
          { type: 'watch_wind', label: '替怀表上发条' }
        ]
        : [
          { type: 'care_cloak', label: '替她拢紧斗篷' },
          { type: 'watch_wind', label: '替怀表上发条' }
        ]);

    var capHtml = capsules.map(function (c) {
      return '<button type="button" class="hosp-brass-btn" data-hosp-action="' + _esc(c.type) + '">' + _esc(c.label) + '</button>';
    }).join('');

    var handsSvg = ''
      + '<svg class="hosp-watch-hands" viewBox="0 0 100 100" aria-hidden="true">'
      + '<line x1="50" y1="56.5" x2="50" y2="39" stroke="#f0d290" stroke-width="2.3" stroke-linecap="round" />'
      + '<line x1="50" y1="56.5" x2="65" y2="56.5" stroke="#d5ac5e" stroke-width="1.7" stroke-linecap="round" />'
      + '<g class="hosp-w-sec"><line x1="50" y1="63" x2="50" y2="31" stroke="#e94b5c" stroke-width="1.35" stroke-linecap="round" /></g>'
      + '<circle cx="50" cy="56.5" r="2.7" fill="#faebc1" stroke="#5a3d16" stroke-width="0.9" />'
      + '</svg>';

    return ''
      + '<div class="hosp-brass-vault" data-watch="' + _esc(watchId) + '" data-realm="' + _esc(isModern ? 'modern' : 'fantasy') + '">'
      + (trayBg ? '<img class="hosp-tray-bg" src="' + _esc(trayBg) + '" alt="" />' : '')
      + '<div class="hosp-tray-scrim"></div>'
      + '<div class="hosp-vault-inner">'
      + '  <div class="hosp-watch-head" data-hosp-toggle="watch">'
      + '    <div class="hosp-watch-row">'
      + '      <div class="hosp-watch-dial sm">'
      + (watchOk ? '<img class="hosp-w-img ok" src="' + _esc(watchOk) + '" alt="旧黄铜怀表" />' : '')
      + (watchJam ? '<img class="hosp-w-img jam" src="' + _esc(watchJam) + '" alt="卡停怀表" />' : '')
      + handsSvg
      + '      </div>'
      + '      <div class="hosp-watch-copy">'
      + '        <div class="hosp-watch-title">旧黄铜怀表（' + _esc(_watchStateText(watchId)) + '）</div>'
      + '        <div class="hosp-watch-sub">' + _esc(note) + '</div>'
      + '      </div>'
      + '    </div>'
      + '    <span class="hosp-watch-hint">' + (expanded ? '收起 ▴' : '检视 ▾') + '</span>'
      + '  </div>'
      + (expanded
        ? ('  <div class="hosp-watch-body">'
          + '    <div class="hosp-watch-dial lg">'
          + (watchOk ? '<img class="hosp-w-img ok" src="' + _esc(watchOk) + '" alt="" />' : '')
          + (watchJam ? '<img class="hosp-w-img jam" src="' + _esc(watchJam) + '" alt="" />' : '')
          + handsSvg
          + '    </div>'
          + '    <div class="hosp-watch-panel">'
          + '      <div class="hosp-watch-clue">' + _esc(clue) + '</div>'
          + '      <div class="hosp-watch-caps">' + capHtml + '</div>'
          + '      <div class="hosp-watch-toast">' + _esc(toast || '') + '</div>'
          + '    </div>'
          + '  </div>')
        : '')
      + '</div></div>';
  }

  /**
   * 依据某楼不可变快照与当楼短记生成纯沉浸内嵌状态卡片 HTML（13 件 WebP 全实装）
   */
  function buildCardMarkup(snap, rawMeta, assets, cdnBase) {
    var s = snap || { r: 'fantasy', loc: 'inn', p: '傍晚', b: 85, vt: 100, st: 58, ga: 15, w: 'normal', m: 'none', rf: 0 };
    var meta = rawMeta || {};
    var isModern = s.r === DATA.REALMS.MODERN;
    var isOver = Number(s.b) > 100;
    var isSoft = Number(s.b) === 100;
    var vital = Number(s.vt != null ? s.vt : 100);
    var stable = Number(s.st != null ? s.st : 58);
    var alertVal = Number(s.ga != null ? s.ga : 15);
    var bpm = _calcBpmFromSnap(s);
    var vitalBand = vital <= 45 ? 'critical' : (vital <= 72 ? 'warn' : 'normal');
    var ecgBand = (bpm >= 104 || isOver || stable <= 35) ? 'danger' : ((bpm >= 84 || alertVal >= 60) ? 'warn' : 'calm');
    var alertBand = alertVal >= 75 ? 'danger' : (alertVal >= 45 ? 'warn' : 'low');

    var locInfo = DATA.LOCATIONS[s.loc] || (isModern ? DATA.LOCATIONS.ward7 : DATA.LOCATIONS.inn);
    var niseProfile = DATA.CAST_PROFILES.nise;
    var thought = meta.thought || (isModern ? '哥哥黑眼圈好重……我得乖乖吃药，别拖累他。' : '笨蛋哥哥刚才看我的眼神怪怪的，才不是因为怕冷才往他袖口蹭。');
    var outfit = meta.outfit || (isModern ? niseProfile.modernOutfit : niseProfile.fantasyOutfit);
    var medWithheld = s.m === 'skip' || s.m === 'reduce';
    var crackAlpha = Math.max(0, Math.min(1, (80 - vital) / 45));
    var overPx = isOver ? (10 + Math.round((Math.max(0, Number(s.b) - 100) / 20) * 20)) : 0;

    var bgSrc = resolveAssetSrc(isModern ? 'modern_bg_tex' : 'fantasy_bg_tex', assets, cdnBase);
    var cornerSrc = resolveAssetSrc(isModern ? 'modern_corner' : 'fantasy_corner', assets, cdnBase);
    var stopperSrc = resolveAssetSrc(isModern ? 'modern_bond_lock' : 'bond_seal', assets, cdnBase);
    var clipSrc = isModern ? resolveAssetSrc('modern_clip', assets, cdnBase) : '';
    var vialSrc = isModern ? resolveAssetSrc('modern_med_vial', assets, cdnBase) : '';
    var cNormSrc = !isModern ? resolveAssetSrc('crystal_normal', assets, cdnBase) : '';
    var cCrackSrc = !isModern ? resolveAssetSrc('crystal_cracked', assets, cdnBase) : '';

    var cornerCls = isModern ? 'hosp-m-corner' : 'hosp-f-corner';
    var cornersHtml = cornerSrc
      ? ('<div class="hosp-corners" aria-hidden="true">'
        + '<img class="' + cornerCls + ' tl" src="' + _esc(cornerSrc) + '" alt="" />'
        + '<img class="' + cornerCls + ' tr" src="' + _esc(cornerSrc) + '" alt="" />'
        + '<img class="' + cornerCls + ' bl" src="' + _esc(cornerSrc) + '" alt="" />'
        + '<img class="' + cornerCls + ' br" src="' + _esc(cornerSrc) + '" alt="" />'
        + '</div>')
      : '';

    var rightInstrument = isModern
      ? ('<div class="hosp-inst hosp-inst-m">'
        + '  <div class="hosp-inst-hd"><span><i class="hosp-led"></i>ST.BIRCH · BED-07</span><span>' + _esc(isOver ? 'ALRM · TACHY' : (ecgBand === 'danger' ? 'ALRM · UNSTABLE' : 'SINUS · NORM')) + '</span></div>'
        + '  <div class="hosp-ecg-nums"><div><span class="hosp-heart">♥</span><strong>' + _esc(bpm) + '</strong><small>BPM</small></div><div class="hosp-stab"><small>STAB</small><b>' + _esc(stable) + '%</b></div></div>'
        + '  <div class="hosp-cvs-box"><canvas class="hosp-ecg-cvs" width="320" height="78"></canvas><span class="hosp-lbl-t">II · ECG</span><span class="hosp-lbl-b">CH2 · EEG</span></div>'
        + '  <div class="hosp-inst-ft"><span>' + _esc(medWithheld ? '暂缓给药 · 督导复核中' : '临床观察 · 规程内') + '</span><span>古兰警觉 <b>' + _esc(alertVal) + '%</b></span></div>'
        + '</div>')
      : ('<div class="hosp-inst hosp-inst-f">'
        + '  <div class="hosp-inst-hd"><span>魔脉测候</span><span>' + _esc(vitalBand === 'critical' ? '警兆 · 骤寒' : (vitalBand === 'warn' ? '波动 · 滞涩' : (isOver ? '炽盛 · 共鸣' : '平稳 · 暖流'))) + '</span></div>'
        + '  <div class="hosp-crys-row">'
        + '    <div class="hosp-crys-box">'
        + (cNormSrc ? '<img class="hosp-crys-img" src="' + _esc(cNormSrc) + '" style="opacity:' + (1 - crackAlpha * 0.92).toFixed(2) + '" alt="" />' : '')
        + (cCrackSrc ? '<img class="hosp-crys-img" src="' + _esc(cCrackSrc) + '" style="opacity:' + crackAlpha.toFixed(2) + '" alt="" />' : '')
        + '    </div>'
        + '    <div class="hosp-crys-meta"><small>魔力安定</small><strong>' + _esc(vital) + '%</strong><span>' + _esc(vitalBand === 'critical' ? '回路受阻 · 寒意反噬' : (vitalBand === 'warn' ? '流转略滞 · 气息不稳' : '回路充盈 · 温润顺畅')) + '</span></div>'
        + '  </div>'
        + '  <div class="hosp-mana-box"><canvas class="hosp-mana-cvs" width="300" height="28"></canvas></div>'
        + '</div>');

    var riftBar = s.rf
      ? ('<div class="hosp-rift-bar"><span>' + _esc(isModern ? '监护仪底噪夹杂灼热杂波 · 读数偏离常规警戒' : '耳畔一瞬掠过清冷规律的滴答，与当下声响重拍') + '</span><b>' + _esc(isModern ? (isOver ? (s.b + ' / 100') : '波形异常') : '节拍重叠') + '</b></div>')
      : '';

    return ''
      + '<div class="hosp-card-shell' + (s.rf ? ' has-rift' : '') + '" data-realm="' + _esc(isModern ? 'modern' : 'fantasy') + '"'
      + ' data-vital-band="' + _esc(vitalBand) + '" data-ecg-band="' + _esc(ecgBand) + '"'
      + ' data-alert-band="' + _esc(alertBand) + '" data-overflow="' + (isOver ? 'true' : 'false') + '"'
      + ' style="--beat:' + (60 / bpm).toFixed(3) + 's;">'
      + (clipSrc ? '<div class="hosp-clip-wrap"><img class="hosp-clip-img" src="' + _esc(clipSrc) + '" alt="" /></div>' : '')
      + '<div class="hosp-bg-layer">' + (bgSrc ? '<img class="hosp-bg-img" src="' + _esc(bgSrc) + '" alt="" />' : '') + '<div class="hosp-bg-veil"></div></div>'
      + cornersHtml
      + '<div class="hosp-top"><div><span class="hosp-seal">' + _esc(isModern ? 'WARD-07' : '北境旅途') + '</span><b>' + _esc(locInfo.label) + '</b><small>' + _esc(s.p || '傍晚') + '</small></div><small class="hosp-code">' + _esc(isModern ? 'PT-07-NISE' : 'ARCANE · II') + '</small></div>'
      + '<div class="hosp-grid">'
      + '  <div class="hosp-col-l">'
      + '    <div class="hosp-hero"><div class="hosp-ava"><b>妮</b><small>' + _esc(isModern ? 'BED-07' : 'MAGE·II') + '</small></div>'
      + '      <div class="hosp-hero-tx"><div class="hosp-hero-t"><b>妮丝</b><small>' + _esc(isModern ? niseProfile.modernRole : niseProfile.fantasyRole) + '</small><span class="hosp-stage' + (isOver ? ' over' : '') + '">' + _esc(_stageLabel(Number(s.b), isModern)) + '</span></div>'
      + '      <div class="hosp-outfit">穿着：' + _esc(outfit) + '</div></div></div>'
      + '    <div class="hosp-bond"><div class="hosp-bond-hd"><span>' + _esc(isModern ? '情感依存' : '兄妹羁绊') + '</span><b class="' + (isOver ? 'over' : '') + '">' + _esc(s.b) + ' <small>/ 100</small></b></div>'
      + '      <div class="hosp-bond-bar"><div class="hosp-rail">'
      + (stopperSrc ? '<img class="hosp-stopper' + (isOver ? ' broken' : (isSoft ? ' soft' : '')) + '" src="' + _esc(stopperSrc) + '" alt="" />' : '')
      + '        <div class="hosp-fill" style="width:' + Math.min(100, Number(s.b)) + '%"></div>'
      + '        <div class="hosp-breach' + (isOver ? ' active' : '') + '" style="width:' + overPx + 'px"></div>'
      + '      </div></div>'
      + '      <div class="hosp-bond-ft"><span>0</span><span>' + (isOver ? '数值越出常规刻度' : '') + '</span><span>100</span></div></div>'
      + '    <div class="hosp-mind-row"><div class="hosp-mind"><small>' + _esc(isModern ? '患者心声' : '妮丝心声') + '</small><div>' + _esc(thought) + '</div></div>'
      + (isModern && vialSrc ? ('<div class="hosp-vial' + (medWithheld ? ' withheld' : '') + '"><img src="' + _esc(vialSrc) + '" alt="" /><span>' + _esc(medWithheld ? '暂缓给药' : '按嘱给药') + '</span></div>') : '')
      + '    </div>'
      + '  </div>'
      + rightInstrument
      + '</div>'
      + riftBar
      + '<div class="hosp-bot"><span>旧黄铜怀表：' + _esc(_watchStateText(s.w)) + '</span><span>' + _esc(isModern ? (medWithheld ? '医嘱：暂缓给药 · 督导复核' : '医嘱：按嘱临床观察') : '北境小队同行中') + '</span></div>'
      + '</div>';
  }

  function _extractNiseFallbackMeta(rawText) {
    var out = { thought: '', outfit: '' };
    var text = String(rawText || '').replace(/\r\n/g, '\n');
    var block = text.match(/【妮丝】([\s\S]*?)(?=【[^】]+】|$)/);
    if (!block) return out;
    var tm = block[1].match(/(?:想法|心声)[：:]\s*([^\n]+)/);
    var om = block[1].match(/(?:穿着|服装)[：:]\s*([^\n]+)/);
    if (tm) out.thought = tm[1].trim().slice(0, 80);
    if (om) out.outfit = om[1].trim().slice(0, 80);
    return out;
  }

  /**
   * 活化单个由 RX 2 输出的 .hosp-card 容器（全量 DOM 判空）
   */
  function hydrateCardElement(cardEl, assets, cdnBase) {
    if (!cardEl || cardEl.getAttribute('data-hosp-hydrated') === '1') return false;
    var rawSnap = cardEl.getAttribute('data-hosp-snap') || '';
    var snap = null;
    if (rawSnap) {
      try { snap = JSON.parse(rawSnap); } catch (_) { snap = null; }
    }
    var preEl = cardEl.querySelector ? cardEl.querySelector('pre') : null;
    var fromPre = _extractNiseFallbackMeta(preEl ? preEl.textContent : '');
    var rawMeta = {
      thought: cardEl.getAttribute('data-hosp-thought') || fromPre.thought,
      outfit: cardEl.getAttribute('data-hosp-outfit') || fromPre.outfit
    };
    cardEl.innerHTML = buildCardMarkup(snap, rawMeta, assets, cdnBase);
    cardEl.setAttribute('data-hosp-hydrated', '1');
    return true;
  }

  function _samplePqrst(u) {
    if (u > 0.10 && u < 0.20) return -0.14 * Math.sin((u - 0.10) / 0.10 * Math.PI);
    if (u >= 0.24 && u < 0.27) return 0.18 * ((u - 0.24) / 0.03);
    if (u >= 0.27 && u < 0.305) return 0.18 - 1.18 * ((u - 0.27) / 0.035);
    if (u >= 0.305 && u < 0.34) return -1.0 + 1.38 * ((u - 0.305) / 0.035);
    if (u >= 0.34 && u < 0.37) return 0.38 * (1 - (u - 0.34) / 0.03);
    if (u >= 0.46 && u < 0.62) return -0.24 * Math.sin((u - 0.46) / 0.16 * Math.PI);
    return 0;
  }

  function _hudStylesText() {
    return ''
      + '.hosp-card-shell{position:relative;border-radius:12px;margin:10px 0 8px;font-size:12px;line-height:1.45;overflow:visible}'
      + '.hosp-card-shell[data-realm="fantasy"]{background:#0f1118;border:1px solid rgba(196,146,92,.44);color:#f0e5e7}'
      + '.hosp-card-shell[data-realm="modern"]{margin-top:24px;background:#eff5fa;border:1px solid #b4c6d6;color:#172536}'
      + '.hosp-clip-wrap{position:absolute;top:-20px;left:50%;transform:translateX(-50%);width:104px;height:43px;pointer-events:none;z-index:10}'
      + '.hosp-clip-img{width:100%;height:100%;object-fit:contain;display:block}'
      + '.hosp-bg-layer{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:0}'
      + '.hosp-bg-img{width:100%;height:100%;object-fit:cover;opacity:.92}'
      + '.hosp-bg-veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,9,14,.18),rgba(8,9,14,.36))}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-bg-veil{background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(206,222,235,.2))}'
      + '.hosp-corners{position:absolute;inset:0;pointer-events:none;z-index:7}'
      + '.hosp-f-corner,.hosp-m-corner{position:absolute;object-fit:contain}'
      + '.hosp-f-corner{width:48px;height:48px}.hosp-m-corner{width:40px;height:40px}'
      + '.tl{top:-2px;left:-2px}.tr{top:-2px;right:-2px;transform:scaleX(-1)}.bl{bottom:-2px;left:-2px;transform:scaleY(-1)}.br{bottom:-2px;right:-2px;transform:scale(-1,-1)}'
      + '.hosp-top,.hosp-grid,.hosp-rift-bar,.hosp-bot{position:relative;z-index:4}'
      + '.hosp-top{display:flex;justify-content:space-between;align-items:center;padding:12px 22px 8px;border-bottom:1px solid rgba(180,150,120,.2)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-top{padding-top:18px;border-bottom-color:rgba(152,176,196,.45)}'
      + '.hosp-seal{display:inline-block;padding:1px 8px;border-radius:4px;font-weight:700;margin-right:8px;background:rgba(214,69,80,.3);border:1px solid rgba(244,142,152,.5);color:#ffd6da}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-seal{background:#1a3347;border-color:#305573;color:#7ee8d8;font-family:monospace}'
      + '.hosp-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:12px;padding:11px 18px}'
      + '@media(max-width:600px){.hosp-grid{grid-template-columns:1fr}}'
      + '.hosp-col-l{display:flex;flex-direction:column;gap:8px;min-width:0}'
      + '.hosp-hero{display:flex;gap:10px;align-items:center}'
      + '.hosp-ava{width:46px;height:46px;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(218,168,112,.5);background:rgba(38,12,18,.88);color:#ffe2e5}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-ava{background:#eef4f9;border-color:#95afc4;color:#1e3a52}'
      + '.hosp-hero-tx{flex:1;min-width:0}.hosp-hero-t{display:flex;align-items:center;gap:6px;flex-wrap:wrap}'
      + '.hosp-outfit{opacity:.76;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}'
      + '.hosp-stage{margin-left:auto;padding:1px 8px;border-radius:99px;font-weight:600;border:1px solid rgba(240,174,118,.48);background:rgba(217,122,69,.2);color:#fbd0a5}'
      + '.hosp-stage.over{border-color:#ff5c72;background:rgba(235,52,78,.28);color:#ffa8b4}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-stage{background:#e0eef8;border-color:#aac4d8;color:#264c68}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-stage.over{background:#ffe2e6;border-color:#e11d48;color:#be123c}'
      + '.hosp-bond{padding:8px 10px;border-radius:8px;background:rgba(9,8,13,.6);border:1px solid rgba(218,174,120,.16)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-bond{background:rgba(255,255,255,.8);border-color:#c5d6e4}'
      + '.hosp-bond-hd,.hosp-bond-ft{display:flex;justify-content:space-between;align-items:center}.hosp-bond-hd b.over{color:#ff5568}'
      + '.hosp-bond-bar{height:11px;padding-right:28px;margin:6px 0 4px}.hosp-rail{position:relative;height:100%;border-radius:99px;background:#14101a;border:1px solid rgba(218,174,120,.24)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-rail{background:#dce6ef;border-color:#b5c8d8}'
      + '.hosp-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#8e3124,#eb4458,#ff9aa3)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-fill{background:linear-gradient(90deg,#2e6d94,#38b2ac,#5eead4)}'
      + '.hosp-stopper{position:absolute;right:-12px;top:50%;width:24px;height:34px;object-fit:contain;transform:translateY(-50%);z-index:6}'
      + '.hosp-stopper.broken{transform:translateY(-54%) rotate(15deg) scale(1.1);filter:drop-shadow(0 0 10px rgba(255,56,85,.95))}'
      + '.hosp-breach{position:absolute;left:100%;top:-2px;bottom:-2px;border-radius:0 99px 99px 0;background:linear-gradient(90deg,#ff2848,#ff6b7d,transparent);opacity:0}'
      + '.hosp-breach.active{opacity:1}'
      + '.hosp-mind-row{display:flex;gap:8px;align-items:stretch}'
      + '.hosp-mind{flex:1;padding:7px 10px;border-radius:8px;background:rgba(12,10,16,.64);border-left:3px solid #e04f5e}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-mind{background:rgba(255,255,255,.86);border-left-color:#2f6c8f}'
      + '.hosp-vial{width:76px;flex-shrink:0;border-radius:8px;padding:5px;background:rgba(255,255,255,.88);border:1px solid #b8cddf;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}'
      + '.hosp-vial img{width:34px;height:40px;object-fit:contain}.hosp-vial.withheld{border-color:#e11d48;background:#fff1f3;color:#be123c}'
      + '.hosp-inst{border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;justify-content:space-between}'
      + '.hosp-inst-f{background:radial-gradient(circle at 38% 48%,rgba(214,46,66,.22),rgba(8,8,13,.92));border:1px solid rgba(218,164,110,.32)}'
      + '.hosp-inst-m{background:linear-gradient(175deg,#091119,#050a0f);border:1px solid #22384c;color:#d8ecf8}'
      + '.hosp-inst-hd,.hosp-inst-ft,.hosp-ecg-nums{display:flex;justify-content:space-between;align-items:center}'
      + '.hosp-crys-row{display:flex;align-items:center;gap:10px}.hosp-crys-box{position:relative;width:108px;height:108px;flex-shrink:0}'
      + '.hosp-crys-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}'
      + '.hosp-crys-meta{display:flex;flex-direction:column;gap:2px}.hosp-crys-meta strong{font-size:24px;font-family:monospace}'
      + '.hosp-mana-box{height:28px;border-radius:6px;background:#06050a;overflow:hidden;margin-top:4px}'
      + '.hosp-cvs-box{position:relative;height:78px;border-radius:6px;background:#03070b;border:1px solid rgba(78,240,212,.22);overflow:hidden;margin:4px 0}'
      + '.hosp-cvs-box canvas,.hosp-mana-box canvas{width:100%;height:100%;display:block}'
      + '.hosp-lbl-t,.hosp-lbl-b{position:absolute;left:6px;font-size:10px;font-family:monospace;opacity:.75}.hosp-lbl-t{top:3px;color:#7ee8d8}.hosp-lbl-b{bottom:3px;color:#7dd3fc}'
      + '.hosp-heart{color:#4ef0d4;margin-right:6px;font-size:16px}.hosp-led{display:inline-block;width:6px;height:6px;border-radius:50%;background:#4ef0d4;margin-right:5px}'
      + '.hosp-rift-bar{margin:0 18px 8px;padding:5px 10px;border-radius:6px;display:flex;justify-content:space-between;background:rgba(12,24,34,.92);border:1px solid rgba(78,240,212,.5);color:#9bf5e6}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-rift-bar{background:rgba(36,12,20,.94);border-color:rgba(235,68,86,.6);color:#ffc2c9}'
      + '.hosp-bot{display:flex;justify-content:space-between;padding:7px 22px 8px;border-top:1px solid rgba(180,150,120,.16);opacity:.85}'
      + '#' + DOCK_ID + '{position:fixed;right:14px;bottom:14px;z-index:9990;max-width:440px;width:calc(100vw - 28px);font-size:12px}'
      + '.hosp-brass-vault{position:relative;border-radius:10px;background:#16110d;border:1px solid rgba(197,155,82,.64);color:#ebe2d3;overflow:hidden;box-shadow:0 10px 26px rgba(0,0,0,.46)}'
      + '.hosp-tray-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.92;pointer-events:none}'
      + '.hosp-tray-scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(16,10,6,.2),rgba(10,7,5,.65));pointer-events:none}'
      + '.hosp-vault-inner{position:relative;z-index:2}'
      + '.hosp-watch-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;cursor:pointer}'
      + '.hosp-watch-row{display:flex;align-items:center;gap:10px;min-width:0}'
      + '.hosp-watch-dial{position:relative;flex-shrink:0}.hosp-watch-dial.sm{width:44px;height:44px}.hosp-watch-dial.lg{width:76px;height:76px}'
      + '.hosp-w-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.hosp-w-img.jam{opacity:0}'
      + '.hosp-brass-vault[data-watch="jammed"] .hosp-w-img.ok{opacity:.06}.hosp-brass-vault[data-watch="jammed"] .hosp-w-img.jam{opacity:1}'
      + '.hosp-watch-hands{position:absolute;inset:0;width:100%;height:100%}'
      + '.hosp-watch-copy{min-width:0}.hosp-watch-title{font-weight:700;color:#f4d898;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.hosp-watch-sub{opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.hosp-watch-body{display:flex;gap:12px;align-items:center;padding:10px 12px;border-top:1px solid rgba(197,155,82,.3)}'
      + '.hosp-watch-panel{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}'
      + '.hosp-watch-caps{display:flex;flex-wrap:wrap;gap:6px}'
      + '.hosp-brass-btn{border:1px solid rgba(218,178,104,.55);background:rgba(197,155,82,.22);color:#f8e9c6;padding:4px 9px;border-radius:6px;cursor:pointer;font-size:12px}'
      + '.hosp-watch-toast{color:#f4d898;min-height:16px}';
  }

  /**
   * 热插拔挂载独立怀表托盘 HUD + 楼层卡片活化器（先调旧实例 stop()，严禁顶层 return 死锁）
   * @param {Object} options { adapter, assets, cdnBase, documentRef, container }
   */
  function mountHud(options) {
    var opts = options || {};
    if (root.HOSP_ACTIVE_HUD && typeof root.HOSP_ACTIVE_HUD.stop === 'function') {
      root.HOSP_ACTIVE_HUD.stop();
    }

    var doc = opts.documentRef || (typeof document !== 'undefined' ? document : null);
    var adapter = opts.adapter || root.HOSP_ACTIVE_ADAPTER || null;
    var assets = opts.assets || root.HOSP_UI_ASSETS || {};
    var cdnBase = opts.cdnBase || '';
    var expanded = false;
    var lastToast = '';
    var rafId = null;
    var observer = null;
    var unsub = null;
    var dockEl = null;
    var styleEl = null;
    var stopped = false;

    function _renderDock(displayState) {
      if (!dockEl || stopped) return;
      var ds = displayState || (adapter && typeof adapter.getDisplayState === 'function' ? adapter.getDisplayState() : null);
      if (!ds) return;
      dockEl.innerHTML = buildWatchMarkup(ds, assets, cdnBase, expanded, lastToast);
    }

    function _scanCards() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return;
      var nodes = doc.querySelectorAll('.hosp-card[data-hosp-snap]');
      for (var i = 0; i < nodes.length; i++) {
        hydrateCardElement(nodes[i], assets, cdnBase);
      }
    }

    function _startOscilloscopes() {
      if (!doc || typeof root.requestAnimationFrame !== 'function') return;
      var phase = 0;
      var manaT = 0;
      var tick = function () {
        if (stopped) return;
        phase = (phase + 0.018) % 1;
        manaT += 0.05;
        var ecgNodes = doc.querySelectorAll ? doc.querySelectorAll('.hosp-ecg-cvs') : [];
        for (var i = 0; i < ecgNodes.length; i++) {
          var cvs = ecgNodes[i];
          var ctx = cvs && cvs.getContext ? cvs.getContext('2d') : null;
          if (!ctx) continue;
          var w = cvs.width, h = cvs.height;
          ctx.fillStyle = '#03070b';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#4ef0d4';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (var x = 0; x < w; x += 2) {
            var u = ((x / w) * 2.2 + phase) % 1;
            var y = 32 + _samplePqrst(u) * 20;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        var manaNodes = doc.querySelectorAll ? doc.querySelectorAll('.hosp-mana-cvs') : [];
        for (var j = 0; j < manaNodes.length; j++) {
          var mc = manaNodes[j];
          var mctx = mc && mc.getContext ? mc.getContext('2d') : null;
          if (!mctx) continue;
          var mw = mc.width, mh = mc.height;
          mctx.fillStyle = '#06050a';
          mctx.fillRect(0, 0, mw, mh);
          mctx.strokeStyle = '#ea5262';
          mctx.lineWidth = 1.6;
          mctx.beginPath();
          for (var mx = 0; mx < mw; mx += 2) {
            var my = mh / 2 + Math.sin(mx * 0.06 - manaT) * 8 * Math.sin((mx / mw) * Math.PI);
            if (mx === 0) mctx.moveTo(mx, my); else mctx.lineTo(mx, my);
          }
          mctx.stroke();
        }
        rafId = root.requestAnimationFrame(tick);
      };
      rafId = root.requestAnimationFrame(tick);
    }

    function _onDockClick(ev) {
      var target = ev && ev.target;
      if (!target || typeof target.closest !== 'function') return;
      var actBtn = target.closest('[data-hosp-action]');
      if (actBtn && adapter && typeof adapter.runLocalAction === 'function') {
        var actType = actBtn.getAttribute('data-hosp-action');
        var res = adapter.runLocalAction(null, { type: actType });
        lastToast = res && res.toast ? res.toast : '';
        _renderDock();
        return;
      }
      if (target.closest('[data-hosp-toggle="watch"]')) {
        expanded = !expanded;
        _renderDock();
      }
    }

    // 全量 DOM 判空守卫：无头测试或非完整宿主环境中不抛异常
    if (doc && doc.head && doc.body) {
      var oldStyle = doc.getElementById ? doc.getElementById(STYLE_ID) : null;
      if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle);
      styleEl = doc.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.textContent = _hudStylesText();
      doc.head.appendChild(styleEl);

      var oldDock = doc.getElementById ? doc.getElementById(DOCK_ID) : null;
      if (oldDock && oldDock.parentNode) oldDock.parentNode.removeChild(oldDock);
      dockEl = doc.createElement('div');
      dockEl.id = DOCK_ID;
      dockEl.addEventListener('click', _onDockClick);
      (opts.container || doc.body).appendChild(dockEl);

      _renderDock();
      _scanCards();
      _startOscilloscopes();

      if (typeof root.MutationObserver === 'function') {
        observer = new root.MutationObserver(function () { _scanCards(); });
        observer.observe(doc.body, { childList: true, subtree: true });
      }
    }

    if (adapter && typeof adapter.subscribe === 'function') {
      unsub = adapter.subscribe(function (ds) {
        _renderDock(ds);
        _scanCards();
      });
    }

    var handle = Object.freeze({
      refresh: function () { _renderDock(); _scanCards(); },
      stop: function () {
        stopped = true;
        if (rafId && typeof root.cancelAnimationFrame === 'function') {
          root.cancelAnimationFrame(rafId);
        }
        rafId = null;
        if (observer && typeof observer.disconnect === 'function') observer.disconnect();
        observer = null;
        if (typeof unsub === 'function') unsub();
        unsub = null;
        if (dockEl) {
          if (typeof dockEl.removeEventListener === 'function') dockEl.removeEventListener('click', _onDockClick);
          if (dockEl.parentNode) dockEl.parentNode.removeChild(dockEl);
        }
        if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        dockEl = null;
        styleEl = null;
      }
    });

    root.HOSP_ACTIVE_HUD = handle;
    return handle;
  }

  var api = Object.freeze({
    ADAPTER_READY: Boolean(ADAPTER_MOD),
    resolveAssetSrc: resolveAssetSrc,
    buildWatchMarkup: buildWatchMarkup,
    buildCardMarkup: buildCardMarkup,
    hydrateCardElement: hydrateCardElement,
    mountHud: mountHud
  });

  root.HOSP_APP_HUD = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* === BOOTSTRAP === */
(function (root) {
  "use strict";
  if (!root.HOSP_APP_ADAPTER || !root.HOSP_APP_HUD) return;
  var storage = null;
  try {
    if (typeof localStorage !== "undefined") {
      storage = {
        read: function (k) { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; },
        write: function (k, payload) { localStorage.setItem(k, JSON.stringify(payload)); },
        remove: function (k) { localStorage.removeItem(k); }
      };
    }
  } catch (_) { storage = null; }
  var host = root.HOSP_HOST_BRIDGE || {};
  var eventBus = root.eventSource || (root.TavernHelper && root.TavernHelper.eventBus) || null;
  var adapter = root.HOSP_APP_ADAPTER.installGlobalAdapter({
    storage: storage,
    preinjectedPacks: root.HOSP_PREINJECTED_PACKS || [],
    host: host
  }, eventBus);
  root.HOSP_APP_HUD.mountHud({
    adapter: adapter,
    assets: root.HOSP_UI_ASSETS || {},
    cdnBase: root.HOSP_UI_CDN_BASE || ""
  });
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));