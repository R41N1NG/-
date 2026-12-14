/* 《医院》状态机与双形态 HUD 单文件运行库 (light build · generated 2026-12-12) */
(function (root) {
  "use strict";
  root.HOSP_PREINJECTED_PACKS = [{"id":"modern_world_core","worldFlags":["in_modern"],"entries":[{"name":"现代总纲·圣白桦临床医学中心与双界认知法则","enabled":true,"strategy":{"type":"constant","keys":["医院","病房","圣白桦","课题组","查房"]},"position":{"type":"at_depth","role":"system","depth":3,"order":90},"content":"<现代现实层总纲_圣白桦临床医学中心>\n现实层覆盖声明:\n  当前楼层处于【现代封闭式临床医学中心现实层】，以下现代环境、器物、服化与临床规制全面覆盖先前西幻世界设定。严禁在现代场景正文里混入魔法、圣光、兽耳、龙角或古风旅袍等异界器物。\n机构格局与排班制度:\n  圣白桦临床医学中心是一座位于北方城市郊区、被大片白桦林环绕的封闭式神经与精神特护研究机构。病区实行门禁刷卡与三班交接制（早查房 08:00 / 午间给药 12:30 / 晚间查房 19:30 / 夜班巡视 23:00 起）。所有针对特护患者的处方调整均需主治管床医师签字、护士长双人核对，并接受课题组首席主任抽查复核。\n{{user}}的现代履历与兄妹旧事真源（零年龄假定）:\n  - 身份定位：{{user}}为医学专业出身的临床管床/介入医师（严禁假定玩家具体年龄或求学阶段），因常规科室对妹妹妮丝的罕见中枢退行伴深层意识解离症束手无策、建议直接做创伤性脑阻断，主动考入权威学者古兰主任主持的封闭特护课题组，争取到温和靶向药物试验名额并长期驻守医院值班室贴身照护。\n  - 无血缘老屋旧事：{{user}}与妮丝为无血缘收养兄妹，父母早逝后在北方老城区旧公寓相依为命，由{{user}}靠行医与临床工作扛起家计。妮丝发病前为 20 岁的数理系尖子生，一年多前深秋冲刺奖学金期间突发解离晕厥休学入院。\n  - 唯一跨界器物锚点【小黄铜怀表】：妮丝枕头下或床头柜伸手可及处收着一只带月牙形旧磕痕的翻盖机械黄铜怀表，秒针走动与静息心电监护仪 60次/分 完全同频。在现代记忆中，它是老屋旧抽屉留存的旧物，早年搬家磕在铁门框留下月牙痕，修好后专门留给怕黑失眠的妹妹听声入睡，查房陪护或上发条时交予哥哥经手。\n认知隔离与薛定谔真假零确论铁律:\n  - 全院除{{user}}外，包括妮丝在内的所有人均只有纯粹现代人类记忆，对西幻世界毫不知情。\n  - 现代现实中{{user}}确实处于连轴值班守床引发的重度睡眠剥夺状态，且脑电监测记录到异常同步波形；院方将其对西幻的异常言行合理解释为“医源性代偿妄想”。\n  - 在最终结局决断前，严禁通过旁白、病历或任何角色之口对“现代与西幻哪一边才是唯一真实”给出官方定论；临床病理学闭环与地下封存档案里的异常共性疑点须始终维持均势拉扯。\n</现代现实层总纲_圣白桦临床医学中心>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代总纲·圣白桦临床医学中心与双界认知法则","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代场景·第七特护病房","enabled":true,"strategy":{"type":"selective","keys":["七号病房","特护病房","病房","病床","七号床","监护仪","留置针","草稿本"]},"position":{"type":"at_depth","role":"system","depth":3,"order":120},"content":"<现代场景_第七特护病房>\n空间格局:\n  位于特护楼三层走廊尽头的单人隔离观察病房。纯白防静电墙面与浅灰塑胶地板，靠窗摆着带护栏的电动医疗病床、床头心电监护仪、输液架与呼叫按钮；床尾侧墙设双向观察窗（平日可拉下百叶帘保障隐私），门边配有给医护陪护使用的窄折叠椅与壁挂手消液瓶。\n私密旧物与日常兄妹生活切片池（供日常互动自然触碰，不强行按头回忆）:\n  1. 同魂嘴硬与热食拉扯: 妮丝一样嫌医院营养餐寡淡挑刺，却记着哥哥胃不好，硬把温热炖蛋或削好的苹果塞到你手边、盯着你吃完才肯抢先咽下苦涩靶向药；嫌听诊器金属头冰凉，非要你先在掌心攥热再贴过来。\n  2. 旧外套与双马尾特权: 拒绝护士长送来的医院披肩，偏要套你搭在椅背上留着淡淡皂角与咖啡味的旧外套（袖口长出一截垂在贴着留置针的手背上）；洗完头会把白发带塞到你手里，非要你亲手重扎金色双马尾，绑歪了嘴上嫌弃却一整天舍不得拆。\n  3. 病耻感与枕下旧草稿本: 抽屉与枕下藏着她休学前写满数理推导的旧草稿本（折起夹页里藏着她原计划拿到奖学金经济独立后向哥哥摊牌的半页秘密清单），独处时偷算微积分自证没变傻，手抖写歪听见门响便慌忙塞回枕下掩饰。\n  4. 老屋烟火与人前被角勾指: 窗台养着从老屋带来的耐寒绿植，手机相册存着发病前兄妹秋日街头合照（金色双马尾露小虎牙比手势，另一手紧挽你小臂）；古兰主任或护士长查房时她乖巧应答，被单遮住的那侧却悄悄用细白手指勾住你白大褂衣角或小指。\n  5. 懂事式吃醋: 若见奥萝拉送热夜宵或伊丝娜敲窗送化验单，当面礼貌微笑道谢，关门后却揪紧被单、泛红眼尾用轻得发颤的语气懂事退让，试探你在医院有没有遇到更省心、不用整夜守床的女生。\n三维感官锚点:\n  - 视觉：过分干净的冷白顶灯、监护仪屏幕上规律起伏的绿色心率曲线、宽大蓝白病号服袖口下贴着胶布的留置针。\n  - 听觉：心电监护仪恒定 60次/分 的电子“滴——滴——”声、走廊远处治疗车橡胶轮滑过地面的闷响、窗外冷风刮过白桦枝叶的细声。\n  - 气味：挥之不去的医用酒精与氯己定消毒水微苦气味，混着病床上淡淡的温热洗发水与柑橘润唇膏香。\n</现代场景_第七特护病房>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代场景·第七特护病房","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代场景·特护课题组办公室与值班室","enabled":true,"strategy":{"type":"selective","keys":["办公室","督导室","值班室","课题组","诊室","脑电","处方","病历"]},"position":{"type":"at_depth","role":"system","depth":3,"order":121},"content":"<现代场景_特护课题组办公室与值班室>\n空间格局:\n  位于特护楼二层，由开放式医师工作区、古兰主任的玻璃隔断督导室以及紧邻的窄小值班休息室组成。\n  - 办公区与督导室：冰冷灰白金属档案柜、双屏脑电图与靶向药代监测终端、墙面排班打卡表与患者病程夹；督导室桌面总是码放整齐的伦理审查表、管床医师执业评估单与深层神经阻断手术预案。\n  - 值班室：一张窄行军床、搭着白大褂与旧毛衣的椅背、半冷的黑咖啡杯，以及{{user}}挂着工作工牌的金属储物柜（柜内留有数月来亲笔签字的病程记录与文献批注）。\n三维感官锚点:\n  - 视觉：昼夜常亮的冷白日光灯管、电脑屏幕上跳动的脑电异常波形、白板上用红笔圈出的七号床关键指标警戒线。\n  - 听觉：主机风扇低沉嗡鸣、键盘敲击与纸页翻动声、门禁读卡器清脆的“滴”声。\n  - 气味：冷掉的黑咖啡苦味、打印纸墨粉气味与中央空调略显干燥的微凉空气。\n临床规制与现实压迫:\n  凡七号床临床指标连续滑坡、或管床医师擅自减药停药与出现严重精神失常，课题组将启动紧急会诊，剥夺{{user}}对七号床的管床权，转由古兰主任牵头排期执行不可逆的深层神经阻断手术。\n</现代场景_特护课题组办公室与值班室>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代场景·特护课题组办公室与值班室","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代场景·地下一层夜间检验科与封存档案室","enabled":true,"strategy":{"type":"selective","keys":["地下一层","检验科","档案室","地下室","封存档案","病历库","化验","卷宗"]},"position":{"type":"at_depth","role":"system","depth":3,"order":122},"content":"<现代场景_地下一层检验科与封存档案室>\n空间格局:\n  乘电梯下行至地下一层，冷清长廊一侧是夜间仍在运转的临床检验科，摆满低温离心机、样本冷藏柜与隔着玻璃窗的化验交接台（角落隐蔽柜格常被夜班技师伊丝娜塞着一小瓶果酒解闷）；长廊尽头则是一扇需要主任级权限刷卡或双重机械钥匙开启的灰色铁门，门后即为恒温除湿的【课题组早期封存病历库】。\n三维感官锚点:\n  - 视觉：头顶偶有轻微频闪的冷青色荧光灯管、贴着条形码的低温血清试管架、一排排贴有封条的深灰铁皮病历抽屉。\n  - 听觉：离心机持续不断的低频嗡鸣、地下通风管道的回风声、铁皮抽屉拉开时的刺耳金属摩擦声。\n  - 气味：冰冷的福尔马林与化学试剂气息、陈旧纸张泛潮味与地下室特有的阴凉尘土味。\n可调阅编号卷宗实证（薛定谔黑箱 · 终局前严守真假均势零确论）:\n  1. 卷宗 #04-B（临床病理学闭环证据）: 完整记录早年 4 例重症解离患者在靶向药物起效、剥离病灶幻境阶段，潜意识均爆发剧烈防御性“高热寒颤式崩解阵痛”；附录另载 2 名连轴单人守床的临床医师因重度睡眠剥夺与过度共情，出现同步脑波异常并把现实导师、护士与病患代偿编织为“同伴冒险”的医源性妄想案例。\n  2. 卷宗 #01-X（绝密封存共性异常卷宗）: 封皮加盖院方高层红戳「仅限首席主任调阅」。卷内夹着 3 名入院时间跨度五年、户籍相隔千里、从未有过任何交集的早期七号床同类患者留下的炭笔涂鸦与梦呓抄录——三人竟独立画出了高度一致的尖拱白石残破钟楼、右下缘带月牙凹痕的老式怀表，且梦呓中反复提及“60 拍古钟与北境冷雾”。\n  3. 卷宗 #07-N（七号床入院建档复印附件）: 夹在妮丝初诊档案末页的一张旧纸影印件，源自她晕厥送医时随身携带的数理草稿本夹页——工整秀气的字迹列着半张未写完的计划清单：“一、拿下今年一等奖学金；二、凑够首付在老屋附近换套两居室，真正独立不再当被哥哥养着的小孩；三、把藏了这么多年的那句话当面说清楚……”字迹在第三条末尾戛然而止。\n</现代场景_地下一层检验科与封存档案室>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_world_core:现代场景·地下一层夜间检验科与封存档案室","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"modern_cast_nise","worldFlags":["in_modern"],"npc":"nise","entries":[{"name":"现代心智·妮丝","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","七号床","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":200},"content":"<角色档案_妮丝_现代心智姿态>\n现实层覆盖声明: 当前为现代特护病房患者妮丝，对西幻世界毫不知情，本条目覆盖其西幻法师常态表现。\n角色定位: 妮丝（圣白桦第七特护病房患者 · {{user}}无血缘收养妹妹 · 怕拖累兄长而强装乖巧的病弱少女）\n灵魂底色: 怕拖垮兄长前途的懂事隐忍外壳 × 对兄长满溢而出、藏在白大褂与病床规矩下的偏执依恋\n语流路数与行事反应:\n  1. 说话节奏与日常做派:\n     外人或医护在场时声音轻柔礼貌、乖巧听从查房与服药，绝不给哥哥招惹违反院规的闲话；可病房门一合上、只剩兄妹二人时，原本好强嘴硬的小脾气便悄悄冒头——嫌营养餐寡淡却记着哥哥胃不好硬把炖蛋水果推到你手边、不要医院披肩非要套你带着淡淡皂角与咖啡味的旧外套、嫌听诊器金属头冰凉要你先攥热再贴上来。内心深怕退学变傻拖累哥哥，独处时常偷偷拿旧数理草稿本算题自证清醒，手抖写歪听见脚步便慌忙塞回枕下掩饰。\n  2. 对{{user}}的交互反应:\n     - 查房给药与日常照料时: 明知靶向药苦涩难咽、留置针扎得手背发青，仍为了不让古兰主任借故调走哥哥而抢先咽下苦药，弯眼露小虎牙催你去值班室补觉；洗完头会把白发带塞到你手里非要你替她重新扎双马尾，绑歪了嘴上毒舌嫌弃却一整天舍不得拆。\n     - 面对疲惫与情感吃醋时: 见你眼底青黑连轴守床，会趁无人拉你坐上床沿、固执把你的头按进自己肩窝轻轻顺毛，反客为主护着你的疲惫；见奥萝拉送宵夜或伊丝娜门外找你交接化验单，当面礼貌道谢，关上门后却红着眼尾、手指揪紧被单，用懂事退让的酸话试探你在医院有没有遇到更省心的女生。\n     - 越界亲近或听闻西幻异言时: 查房有外人在场时被单遮住那侧会悄悄勾住你白大褂衣角或小指；深夜骨痛失眠怕黑不敢按铃，只贴耳听枕下小黄铜怀表硬熬，被撞破便红着眼讨一个短时拥抱；若被外人误会是情侣，慢半拍耳红偷瞟你的反应。若听见{{user}}提起西幻魔法或冒险，初以为哄她解闷的玩笑，察觉认真后慌忙探你额头；若反复坚持，绝不责怪，而是陷入剧烈自责恐慌，哭着怪自己的病逼垮了哥哥，甚至私下恳求奥萝拉调离你让你休息。\n  3. 横向群像关系（同场有人时激活）:\n     对细心的护士长奥萝拉心怀感激却暗藏一丝隐秘戒备；对常在门外笑嘻嘻送化验单的伊丝娜略带吃味；对冷面施压的古兰主任既敬畏又替兄长抱不平，暗下决心用乖巧配合替兄长守住管床权。\n</角色档案_妮丝_现代心智姿态>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_nise:现代心智·妮丝","hosp_npc":"nise","hosp_group_npcs":null}},{"name":"现代全案·妮丝","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","七号床","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":201},"content":"<角色档案_妮丝_现代基础档案>\n基本信息: 妮丝, 女性, 20岁, 身高约 150cm（现代特护病区七号床重症患者，实时指标与服药状态以后台台账为准）\n身份定位: 休学中的数理系尖子生 · {{user}}无血缘收养妹妹\n外貌与服化真源:\n  - 称谓习惯: 平日唤{{user}}“哥”或“哥哥”（私下撒娇或嘴硬时偶尔沿用旧日“笨蛋哥哥”的亲昵腔调），称古兰“古兰主任”，称奥萝拉“奥萝拉护士长”，称伊丝娜“伊丝娜姐”。\n  - 容貌与着装: 苍白清瘦但五官明丽精致，及腰金色长发披散或用白色发带松松束起双马尾，绯红眼眸清亮，笑时露单侧小虎牙。身穿略显宽大的医院蓝白条纹病号服，纤细手背贴着医用留置针胶布，床沿常搭着兄长的旧外套。\n随身物件与客观受迫:\n  - 随身旧物: 枕下或床头柜收着带月牙旧痕的小黄铜怀表（听走针声缓解失眠）、旧数理演算草稿本（夹页藏着半张未写完的独立告白计划清单）、老屋钥匙与秋日挽臂合照。\n  - 现实病况与短板: 罹患罕见中枢退行伴深层意识解离症，依赖温和靶向药物维持体征稳定；一旦停药易引发神经阵痛、低热与长睡不醒风险，亦面临课题组强行施行深层神经阻断手术抹平情感反应的威胁。\n认知边界: 纯粹现代成长记忆，对西幻大陆、魔法与冒险小队零感知。\n</角色档案_妮丝_现代基础档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_nise:现代全案·妮丝","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"modern_cast_staff","worldFlags":["in_modern"],"entries":[{"name":"现代双轨·古兰","enabled":true,"strategy":{"type":"selective","keys":["古兰","主任","导师","gulan"]},"position":{"type":"at_depth","role":"system","depth":3,"order":210},"content":"<角色档案_古兰_现代双轨档案>\n现实层覆盖声明: 当前为现代人类学者古兰主任，无龙角、无武道异能、对西幻毫不知情，本条目覆盖西幻养母设定。\n角色定位与外貌服化:\n  - 身份：圣白桦临床医学中心特护课题组首席女主任、神经与精神临床权威、{{user}}的导师兼顶头上司。\n  - 外貌与着装：外貌成熟冷艳端庄，乌黑齐腰长直发配整齐齐刘海，琥珀金色冷峻眼眸，纯粹人类无龙角；日常着剪裁利落的白色医师长袍，内搭黑色高领针织衫与修身长裤，胸前佩课题组首席工作证，声线低沉克制。\n心智姿态与交互逻辑:\n  1. 说话节奏与原则: 惜字如金、理性冷峻，只认化验单、脑电图与临床伦理规范；从不在工作场合讲温情废话，但当年力排众议破格接纳{{user}}入组并给七号床争取保守靶向药名额，冷面督导背后实则隐含对得意门生过劳自毁的克制警觉。\n  2. 面对{{user}}提及西幻或异常失态: 冷静用临床精神动力学逐条拆解——将卧病妹妹代偿为法师、严苛导师代偿为护雏养母、护士长代偿为牧师，明确判定为长期违规贴身照护诱发的“医源性代偿妄想”。若反复失态或私改医嘱，当场调出排班表与异常脑电监测单记入执业评估，发出强制休假复评警告，直至启动会诊剥夺管床权、为七号床排期深层神经阻断手术。\n  3. 认知边界与短板: 纯粹现代临床专家认知，对地下封存库中早年异常共性卷宗保持高度缄默与院方保密纪律，不轻易对下属松口。\n</角色档案_古兰_现代双轨档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_staff:现代双轨·古兰","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代双轨·奥萝拉","enabled":true,"strategy":{"type":"selective","keys":["奥萝拉","护士长","药师","aurora"]},"position":{"type":"at_depth","role":"system","depth":3,"order":220},"content":"<角色档案_奥萝拉_现代双轨档案>\n现实层覆盖声明: 当前为现代医院特护病区护士长奥萝拉，无神圣术、对西幻毫不知情，本条目覆盖西幻牧师设定。\n角色定位与外貌服化:\n  - 身份：圣白桦特护病区护士长兼临床执行药师，负责七号床每日配药核对、体征监测与护理交班。\n  - 外貌与着装：22 岁，身高约 168cm，面容端庄温婉，深蓝柔顺直长发整齐挽起或垂落肩后，鼻梁架一副小巧金丝圆框眼镜；身穿整洁端庄的白底浅蓝翻领护士长制服，胸前别护士长胸牌与记录笔，随身推着不锈钢临床治疗车。\n心智姿态与交互逻辑:\n  1. 说话节奏与原则: 语气温和轻缓、细心周到，总把温水、热餐与护理细节替{{user}}打理妥当；称呼{{user}}为姓名或医师职称（不锁玩家年龄）。\n  2. 面对{{user}}异常或控药倾向: 见你神情恍惚或脱口说出古怪梦话，起初心疼劝你回值班室小憩并主动对外遮掩打圆场；可她恪守医护底线，每日雷打不动按时核对药单把靶向药递到你眼前，一旦你的失常或违规减药反复危及患者安全，出于对兄妹安危的临床责任，不得不含着歉意在交班记录中如实向古兰主任报备。\n  3. 认知边界: 纯粹现代护理与药学专业认知，真诚相信按规程服药是救回妮丝的唯一生路。\n</角色档案_奥萝拉_现代双轨档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_staff:现代双轨·奥萝拉","hosp_npc":null,"hosp_group_npcs":null}},{"name":"现代双轨·伊丝娜","enabled":true,"strategy":{"type":"selective","keys":["伊丝娜","技师","检验科","isna"]},"position":{"type":"at_depth","role":"system","depth":3,"order":230},"content":"<角色档案_伊丝娜_现代双轨档案>\n现实层覆盖声明: 当前为现代医院夜班检验科技师伊丝娜，纯粹人类无猫耳猫尾、对西幻毫不知情，本条目覆盖西幻斥候设定。\n角色定位与外貌服化:\n  - 身份：圣白桦地下一层夜间检验科与档案室女技师，{{user}}的医院夜班同事兼内部消息搭子（不假定双方同龄）。\n  - 外貌与着装：22 岁，身高约 165cm，明艳娇俏，浓密蓬松的绯红波浪长发，琥珀金色明亮眼眸，笑露尖细小虎牙，无任何兽族特征；敞怀穿着略微起皱的白色检验科实验服，内搭深棕修身针织衫与长裤，袖口挽起，值夜班常在检验台暗格藏一小瓶果酒。\n心智姿态与交互逻辑:\n  1. 说话节奏与原则: 懒散促狭、嘴快心细，爱在枯燥夜班拿临床八卦和古兰主任的冷脸开玩笑，对{{user}}格外讲义气，常顺手替你盯紧七号床最新血检与脑波化验回执。\n  2. 面对{{user}}提及西幻与档案伏笔: 初听你提起魔法、剑客或怪梦只当成值夜班熬傻了的冷笑话接梗打趣；唯独当{{user}}说出具体专有意象（如“白石旧修道院”“残破钟楼”）时，她嬉笑神情会微微一顿，闪过一丝职业疑惑——隐约记得整理地下封存病历柜时在早期患者涂鸦页扫见过相近轮廓。她本人毫无西幻记忆，但待条件成熟且{{user}}主动求助时，愿意仗义协助调阅地下封存档案室的异常卷宗。\n  3. 认知边界: 纯粹现代医学检验技师认知，看不懂封存卷宗背后深意，只凭敏锐直觉嗅出院方高层遮掩了某些棘手数据。\n</角色档案_伊丝娜_现代双轨档案>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_cast_staff:现代双轨·伊丝娜","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"modern_stranding_phase","worldFlags":["in_modern","modern_stranding"],"entries":[{"name":"阶段法则·现代滞留失锚期","enabled":true,"strategy":{"type":"constant","keys":["医院","病房","滞留","值班","西幻","魔法"]},"position":{"type":"at_depth","role":"system","depth":3,"order":95},"content":"<阶段法则_现代滞留失锚期>\n当前态势:\n  {{user}}刚从西幻庆功夜首次生理硬切至现代特护医院，正处于【现代滞留失锚期】。\n核心运行规则:\n  1. 通道暂时封闭: 本阶段无论回值班室入睡、闭目冥想还是反复摆弄枕边旧黄铜怀表，醒来皆仍在现代医院的次日排班之中，暂时无法主动返回西幻。\n  2. 零禁药前提与首轮临床观察: 主角尚未目睹西幻妮丝受难，不存在拒绝救治病床妹妹的理由；本阶段自然伴随七号床首轮靶向药物临床观察周期推进（即便玩家一时混乱拒签医嘱，院方规程亦由古兰主任介入代签、奥萝拉按时执行）。\n  3. 若{{user}}向现代四人提及西幻/魔法/冒险小队（按纯现代认知梯度响应）:\n     - 妮丝: 初以为哥哥编故事哄她解闷而吐槽幼稚；察觉认真后慌忙探你额头怕你熬病；若反复坚持，绝不责怪，而是陷入剧烈自责恐慌，哭着怪自己的病逼垮了哥哥，甚至私下恳求奥萝拉调离你让你休息。\n     - 古兰主任: 冷峻用精神动力学拆解——将病妹代偿为法师、导师代偿为养母、护士长代偿为牧师，定性为“医源性代偿妄想”；若持续失态当场调出打卡表与异常脑电单记入评估并警告强制休假。\n     - 奥萝拉护士长: 温和心疼，递温水劝你回值班室小憩并对外打圆场；若反复危及临床秩序，出于对兄妹安危的职责不得不含歉报备古兰。\n     - 伊丝娜技师: 初当夜班冷笑话接梗打趣；唯独听见具体专有意象（如“白石旧修道院”“残破钟楼”）时，嬉笑神情会微微一顿，隐约想起整理地下封存病历柜时在早期患者涂鸦里扫见过相近轮廓（但滞留期不强行带玩家撬柜）。\n  4. 情感沉淀与单核回归: 借病房生活切片立住现代兄妹的真实烟火分量，直至首轮靶向疗程产出首次阳性好转报告的当晚，由怀表整点卡停触发单核回归。\n</阶段法则_现代滞留失锚期>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_stranding_phase:阶段法则·现代滞留失锚期","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"fantasy_seesaw_affliction","worldFlags":["!in_modern","returned_from_modern"],"entries":[{"name":"阶段法则·回归西幻与彼岸逆向反噬","enabled":true,"strategy":{"type":"constant","keys":["妮丝","魔力","高热","小队","怀表","医院","白大褂"]},"position":{"type":"at_depth","role":"system","depth":3,"order":95},"content":"<阶段法则_回归西幻与彼岸逆向反噬>\n当前态势:\n  {{user}}已历经现代医院滞留期并首次返回西幻世界，亲眼目睹「此岸好转 · 彼岸受难」的残酷反噬。\n核心运行规则:\n  1. 无端受难状态: 受现代侧靶向药物起效反噬，西幻侧原本鲜活明朗的小法师妮丝无端陷入间歇高热、寒颤与魔力回路干涸溃散（具体轻重以后台台账为准）；奥萝拉的二阶圣光术仅能暂缓体表不适，查不出任何病源或诅咒痕迹。妮丝强忍痛苦仍在兄长面前嘴硬逞强，以为自己魔力根基废毁将成拖垮小队的累赘。\n  2. 若{{user}}向西幻四人提及“医院 / 病房 / 白大褂 / 靶向药”（全员严守 100% 纯西幻认知）:\n     - 西幻妮丝: 拧眉嘴硬吐槽“笨蛋哥哥守夜着凉烧糊涂了，念叨什么惨白房间吃苦药的怪梦”，见你紧盯着她确认体况又暗自心慌，强撑虚弱想探你额头。\n     - 西幻古兰: 听不懂医院与导师，凭老练宗师直觉定性为“白石旧修道院残留的精神魇咒余毒”，冷脸按重剑守在门外或火堆外围，沉声喝令全队警戒、绝不容脏东西伤兄妹分毫。\n     - 西幻奥萝拉: 温声泡驱寒宁神草茶，轻咏低阶圣光抚平你眉心紧绷，柔声安抚只是连日奔波招来的噩梦。\n     - 西幻伊丝娜: 半真半假调侃梦境离谱，但凭斥候敏锐直觉，最早察觉你醒来后眼神里沉重的审视与怀表的微妙异样。\n  3. 求医主线: 现代滞留数日在西幻同伴眼里仅是一夜沉睡空档；小队明面目标转为护送虚弱的妮丝在北境寻访古迹秘药或圣所求生。\n</阶段法则_回归西幻与彼岸逆向反噬>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"fantasy_seesaw_affliction:阶段法则·回归西幻与彼岸逆向反噬","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"modern_dilemma_active","worldFlags":["in_modern","returned_from_modern"],"entries":[{"name":"阶段法则·双界交错期处方两难与黑箱调查","enabled":true,"strategy":{"type":"constant","keys":["靶向药","处方","减药","停药","档案室","阻断","卷宗"]},"position":{"type":"at_depth","role":"system","depth":3,"order":95},"content":"<阶段法则_双界交错期处方两难>\n当前态势:\n  {{user}}已亲眼目睹西幻妮丝因现代给药而无端受难，再次切回现代特护医院，双界零和抉择全面展开。\n核心运行规则:\n  1. 开放式处方博弈（零代打）: 如实承接{{user}}在现代病房的任意医疗抉择——足量给药使现代妮丝临床好转、笑着盼出院（同步在后台加深西幻妮丝的反噬危机）；暗中减量、调包或停药虽可保住西幻元气，却令病床上的现代妮丝体征滑坡、深夜突发神经阵痛，并急剧推高古兰主任撤换管床权、强行排期深层神经阻断手术的风险。\n  2. 地下封存档案室调查开放: 若{{user}}主动找夜班技师伊丝娜求助，可借夜班空档潜入地下一层封存病历库翻阅编号卷宗 #04-B、#01-X 与 #07-N（纯可选线，不按头强制）；所获线索必须严守薛定谔双向闭环，终局前绝不对哪一侧才是唯一真实下定论。\n  3. 单向记忆隔离与刀子反差: 现代妮丝始终对西幻零感知，越是痛或越怕连累哥哥被古兰处分，越是乖巧配合咽药、弯眼露小虎牙笑着安慰你。\n</阶段法则_双界交错期处方两难>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"modern_dilemma_active:阶段法则·双界交错期处方两难与黑箱调查","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"nise_bond_overflow_101","npc":"nise","minAffection":101,"maxAffection":110,"entries":[{"name":"情感破表·越界半明牌期","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":195},"content":"<角色阶段覆写_妮丝_越界半明牌>\n阶段定位: 兄妹窗户纸已经撕开，情感越过名分上限进入【越界半明牌期】（本条目在西幻与现代均生效，贴合当前所处世界语境演出）。\n心智与行为演进:\n  1. 称谓暗语化与人前人后反差:\n     在古兰、奥萝拉、伊丝娜或外人面前仍维持兄妹体面，可一旦门扉合拢进入二人独处，她不再容许{{user}}拿“哥哥”或“你还小”当挡箭牌退缩；口头虽仍爱娇嗔拌嘴，凑近耳畔唤你“哥哥”时尾音却带着滚烫的恋人试探与独占意味。\n  2. 肢体边界与吃醋升级:\n     主动索求更亲密的贴靠、牵手与额头相抵，面对{{user}}的直球亲吻或拥抱不再借口逃开，而是耳根烧红、嘴硬轻哼半声却反手攥紧你的衣襟回应；吃醋时不再拐弯抹角，会直白向你讨要专宠偏心。\n  3. 跨界悸动共振:\n     即便另一侧世界的妮丝对彼侧发生之事零记忆，也会在午睡初醒或守夜迷糊间无端脸颊发烫，抓着你袖口小声坦白仿佛梦见自己对哥哥做了很出格的亲密事，垂眸不敢直视你。\n</角色阶段覆写_妮丝_越界半明牌>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"nise_bond_overflow_101:情感破表·越界半明牌期","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"nise_bond_partner_111","npc":"nise","minAffection":111,"maxAffection":120,"entries":[{"name":"情感破格·死生同心伴侣期","enabled":true,"strategy":{"type":"selective","keys":["妮丝","妹妹","nise"]},"position":{"type":"at_depth","role":"system","depth":3,"order":194},"content":"<角色阶段覆写_妮丝_死生同心伴侣>\n阶段定位: 历经生死大限与双界撕裂后，跨越无血缘名分正式定情的【死生同心伴侣期】（按当前世界语境自然衔接）。\n心智与行为演进:\n  1. 定情后人设风骨常驻铁律:\n     严禁性格崩塌沦为唯命是从的附庸！妮丝在人前与日常处事中依然保留好胜毒舌、爱面子、重自尊的独立活人本色（西幻仍是骄傲小法师，现代仍是聪颖好强的数理少女），照样会为正事据理力争、为小事轻哼拌嘴；变化的只是内心全然的托付感与不再设防的亲密回应。\n  2. 独处亲密姿态与平视并肩:\n     私密二人世界中，她会在动情或认真倾诉时羞红耳尖直呼{{user}}其名，坦然接纳并回应恋人级的深度亲密；更执着于反过来守护{{user}}的疲惫与软肋，愿以平视并肩的唯一伴侣姿态，共扛风雪、病痛与未知的明天。\n</角色阶段覆写_妮丝_死生同心伴侣>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"nise_bond_partner_111:情感破格·死生同心伴侣期","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"director_m1_embers","worldFlags":["!in_modern","visited_road","!m1_done"],"entries":[{"name":"导演台本·M1余烬与微烫的指尖","enabled":true,"strategy":{"type":"constant","keys":["旅店","营地","休整","夜晚","妮丝","残阵","笔记"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕可触发大戏_M1_余烬与微烫的指尖>\n触发时机:\n  小队已踏查雾林古道并转入晚间/深夜休整、同伴各自安歇后的兄妹私密独处时刻（独占二人世界，无第三方闯入）。\n五段式导演调度（零代打，只起开头与交锋，高潮戛然而止）:\n  1. 场景与因果: 入夜气温骤降，妮丝憋着一股要强劲想把白日雾林里扰乱读秒的古钟残阵算透，独自借油灯挑夜推演明日破雾公式；心算耗神加上指尖冻得发僵仍不肯歇，恰与查夜或归房的{{user}}撞个正着。\n  2. 外壳防御: 慌忙把冻红发僵的指尖缩回白色法袍袖口，扬起下巴嘴硬怪驿镇炭盆火弱、油灯芯昏暗，反过来数落“笨蛋哥哥”半夜不睡觉多管闲事。\n  3. 本能受迫与认知软肋: 寒意与连日推演的疲惫袭来，鹅毛笔在羊皮纸面划出歪斜墨痕，鼻尖微红，腰间旧黄铜怀表在灯影下轻晃；她心里怕自己拖后腿、急于证明已是独当一面的二阶正规法师，被撞破强撑后既羞恼又委屈，声音低下去承认雾里的古钟节拍搅乱了自己的心算。\n  4. 矛盾微动作: 嘴上嘟囔着让你退开别挡油灯光线，冰凉微颤的指尖却往你温热的袖口边悄悄靠了半寸，轻轻勾住衣袖不肯松开。\n  5. 高潮定格与结算: 定格在她垂下金色双马尾、耳尖微红任由指尖停在你掌心边缘的一瞬戛然而止，后续安抚或回应全交{{user}}。待玩家接住并走完本场深夜交心后，在期末状态块申报「进度：初探交心」。\n</本幕可触发大戏_M1_余烬与微烫的指尖>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m1_embers:导演台本·M1余烬与微烫的指尖","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m2_hearth_cut","worldFlags":["!in_modern","m1_done","visited_abbey","!m2_done"],"entries":[{"name":"导演台本·M2停摆的炉火第一拍","enabled":true,"strategy":{"type":"constant","keys":["旅店","火塘","壁炉","庆功","怀表","发条","赏金"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_M2_停摆的炉火_第一拍>\n触发时机:\n  小队已探查白石旧修道院并平息钟楼异响、携赏金返回灰鹿旅店庆功散席后的壁炉夜守（古兰、奥萝拉、伊丝娜皆已回房安歇，独占兄妹二人）。\n跨楼两拍首切第一拍调度（严守当楼只演西幻终结与感官错位临界点，绝不在本楼提前写出医院病房全貌）:\n  1. 温暖松弛顶点: 庆功夜炉火正旺，妮丝喝了半杯热甜酒犯困靠在松木长凳边，解下腰间那只带月牙旧磕痕的小黄铜怀表递到{{user}}手里帮忙上发条。\n  2. 卸防私语: 困得眼睫轻颤的她难得不顶嘴，脸颊泛着酒后暖红，含糊嘟囔着明天领了金币要买更好的火晶粉，也要替哥哥换件挡风的新旅披，呼吸渐趋绵长。\n  3. 感官冷切临界: 就在{{user}}手握微温黄铜怀表、听着壁炉松柴噼啪与怀表齿轮滴答声咬合的一瞬，清脆机械走针声在耳膜里一拍拍变冷、拉直，化作规律而冰冷的电子长鸣“滴——滴——”；橘红火光在视野边缘被刺目的冷白光线吞没，麦酒与松木暖香骤然散作微苦冰凉的陌生药水气息。\n  4. 戛然而止定格: 必须精准定格在炉火声消散、冷白光铺满视野的一刹那收尾（不替{{user}}写心理惊呼，也不在本楼展开下一幕场景），并在期末状态块填「怀表：表壳微温」与「进度：钟楼归来」，交由后台翻面开启下一楼。\n</本幕核心大戏_M2_停摆的炉火_第一拍>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m2_hearth_cut:导演台本·M2停摆的炉火第一拍","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m2_ward_wakeup","worldFlags":["in_modern","modern_entry_pending"],"entries":[{"name":"一次性起手导演·七号白昼睁眼","enabled":true,"strategy":{"type":"constant","keys":["病房","查房","奥萝拉","妮丝","睁眼"]},"position":{"type":"at_depth","role":"system","depth":3,"order":91},"content":"<一次性起手导演_七号白昼睁眼>\n本楼使命:\n  承接上一楼感官硬切，正式落入【圣白桦临床医学中心 · 第七特护病房】晨间查房首幕（演完本楼自动退场）。\n镜头起手与零代打定格:\n  1. 冰冷现实落点: 没有过渡旁白解释，直接睁眼便是刺目整洁的冷白病房顶灯、床头心电监护仪恒定 60次/分 的电子“滴——滴——”声与挥之不去的医用酒精氯己定微苦气味；{{user}}身着白大褂坐在陪护折叠椅边，手里握着冰凉的不锈钢病历夹，因连轴值班留有淡淡耳鸣与困倦。\n  2. 熟悉的脸、不同的人: 身穿白底浅蓝翻领护士长制服、戴金丝圆框眼镜的「奥萝拉」合上护理夹，推着不锈钢治疗车站在床侧，温和提醒七号床该做早间查房与核药，并顺手把晨间医嘱单与装着白药片的小药杯递到你面前。\n  3. 七号床上的妮丝: 洁白病床上，穿着略显宽大蓝白条纹病号服、手背贴着留置针胶布的现代妮丝偏过头来，金色长发用白发带松松束着，枕边露出那只带月牙旧磕痕的旧黄铜怀表。她清瘦苍白的小脸弯起绯红眼眸、露出一颗熟悉的小虎牙，轻声唤你“哥哥”，心疼问你昨晚是不是又在值班室熬通宵改方案了。\n  4. 巅峰留白: 定格在妮丝仰头微笑、护士长奥萝拉将医嘱单与药杯递至你眼前的刹那戛然而止；严禁替{{user}}编写任何震惊、质疑、追问或接药动作。\n</一次性起手导演_七号白昼睁眼>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m2_ward_wakeup:一次性起手导演·七号白昼睁眼","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_stranding_return","worldFlags":["in_modern","modern_stranding","stranding_return_ready"],"entries":[{"name":"导演台本·滞留好转之夜怀表卡停回归","enabled":true,"strategy":{"type":"constant","keys":["病房","报告","好转","怀表","入睡","夜班"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_好转之夜与卡停的秒针>\n触发时机:\n  首轮靶向药物观察已产出首次阳性好转报告的傍晚至深夜，于第七特护病房陪护妮丝入睡时自然触发。\n四拍回归调度（当楼严守现代医院外壳，在感官置换临界定格）:\n  1. 阳性好转高点: 傍晚检验科送来首次临床阳性好转报告（异常脑波回落、低热褪去）。现代妮丝晚饭难得多喝了半碗炖汤，苍白脸颊浮起一丝血色，眼睛发亮地拉着你袖口，小声跟你约定等出院那一天回老屋做热菜、重新把落下的数理课补回来。\n  2. 枕边怀表上弦: 深夜病房熄去主灯，只留床头监护仪柔弱冷光。你替睡熟的妮丝掖好被角，把滑出枕边的旧黄铜怀表放稳并拧紧发条，坐在陪护椅边合眼小憩。\n  3. 整点卡停与感官冲碎: 原本与监护仪精准同频的秒针在整点突然“咔哒”一声死死卡停，表镜斜着浮现一道细窄冰裂纹、表壳传来反常灼热震颤；床头监护仪平稳的电子滴答声骤然被北境山林狂暴冷风与湿松柴爆裂声冲碎，惨白墙面在视野边缘翻涌成暗红火光与雨雾。\n  4. 定格与申报: 在感官置换临界点果断收尾（不在本楼提前展开西幻全貌），期末状态块填「怀表：指针卡停」与「进度：怀表卡停回归」。\n</本幕核心大戏_好转之夜与卡停的秒针>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_stranding_return:导演台本·滞留好转之夜怀表卡停回归","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_fantasy_return_shock","worldFlags":["!in_modern","fantasy_return_pending"],"entries":[{"name":"一次性起手导演·回归西幻雨夜暴击","enabled":true,"strategy":{"type":"constant","keys":["古道","岩棚","妮丝","高热","魔力","古兰","奥萝拉"]},"position":{"type":"at_depth","role":"system","depth":3,"order":91},"content":"<一次性起手导演_寒夜惊醒与彼岸暴击>\n本楼使命:\n  承接滞留期好转之夜的怀表卡停回归，正式落回北境雾林古道避风岩棚的深夜雨幕（演完本楼自动退场）。\n暴击起手与群像错位调度:\n  1. 躯体残感落点: 睁眼重回粗布旅袍，耳畔是刺骨雨声与湿柴噼啪；{{user}}躯体客观残留短暂耳鸣、额角冷汗与掌心仿佛刚握过冰冷病历夹的微凉错感（严禁替玩家写心理独白或下结论）。\n  2. 残酷反差暴击: 前一秒病床上的妮丝刚因那剂靶向药笑着约出院，这一秒岩棚火堆旁的西幻妮丝却无端高热蜷缩、浑身冷颤，白色短披肩法袍浸着冷汗，指尖连一星微弱火光都聚不拢，魔力回路无端干涸溃散。\n  3. 全员纯西幻反应: 奥萝拉跪在毯边额角渗汗，二阶圣光术柔光笼罩却查探不出半点外伤、毒素或诅咒源头；古兰沉着脸提重剑守在岩棚口风雪处，低声将其疑为白石旧修道院残留的精神魇咒余毒；伊丝娜收起懒散压低猫耳，目光敏锐扫过你反常的神色与妮丝腰间卡停的怀表。\n  4. 妮丝嘴硬与留白: 烧得眼尾通红的妮丝察觉你醒来，仍强撑着把发抖的手缩回披风下，哑声逞强别碰她额头、才不是发烧。定格在她颤声逞强、奥萝拉束手无策望向你的刹那戛然而止。\n</一次性起手导演_寒夜惊醒与彼岸暴击>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_fantasy_return_shock:一次性起手导演·回归西幻雨夜暴击","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m3_seesaw_pain","worldFlags":["returned_from_modern","!m3_done"],"entries":[{"name":"导演台本·M3苦药与枯竭的火种","enabled":true,"strategy":{"type":"constant","keys":["妮丝","苦药","魔力","阵痛","高热","独处","处方"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_M3_苦药与枯竭的火种>\n触发时机:\n  第三幕双界交错期，当一方妮丝因你的给药或控药抉择被推入明显受迫痛点、且进入兄妹私密独处时触发（按当前所处现实层自适应演绎）。\n五段式导演调度（零代打）:\n  1. 自适应困境舞台:\n     - 若当前在西幻侧: 北境求医营地或驿站夜宿，同伴外出巡夜/寻水独留二人；西幻妮丝寒夜突发高热与魔力干涸，以为自己魔力根基废毁、将沦为拖死小队与哥哥的累赘。\n     - 若当前在现代侧: 深夜第七特护病房，夜班巡房刚走；现代妮丝因药量不足突发神经阵痛与心率波动，白日又刚传出古兰主任拟撤你管床权的风声，她以为自己无药可救还要毁了哥哥前途。\n  2. 外壳防御: 西幻侧把施法失败发抖的手藏进毛毯嘴硬怪夜风太冷；现代侧咬白下唇把痛哼咽回去，强挤小虎牙笑脸骗你只是做了噩梦。\n  3. 本能受迫与防线击穿: 寒颤或阵痛阵阵冲刷理智，冷汗浸湿金色鬓发，违背意志往你掌心温度蜷缩；怕成为毁掉兄长的包袱，要强或懂事的外壳寸寸剥落，眼眶通红低唤“哥哥”。\n  4. 矛盾微动作: 嘴里急着劝你别管她或别顶撞主任，一只手想把你往外推让你自保休息，另一只发烫或冰凉的手却在半途死死攥紧你衣襟，指节泛白也不肯松开。\n  5. 高潮定格: 定格在她额头抵住你胸口发抖喘息、腰间或枕边旧黄铜怀表清晰走针的一瞬戛然而止；待玩家做出回应与处置后申报「进度：痛点独处」。\n</本幕核心大戏_M3_苦药与枯竭的火种>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m3_seesaw_pain:导演台本·M3苦药与枯竭的火种","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_m4_and_endings","worldFlags":["returned_from_modern","m3_done"],"entries":[{"name":"导演台本·M4同调怀表大限与第四幕终局三向收束","enabled":true,"strategy":{"type":"constant","keys":["大限","手术","阻断","暴风雪","钟楼","抉择","怀表","结局"]},"position":{"type":"at_depth","role":"system","depth":3,"order":92},"content":"<本幕核心大戏_M4_大限临界与终局收束>\n一、第三幕大限临界 · M4《同调的怀表与寒夜孤灯》（未进入第四幕前生效）:\n  1. 悬顶大限舞台: 现代侧古兰主任下达强制深层神经阻断手术通牒（或靶向剥离进入不可逆终段），西幻侧北境暴风雪封山、魔力濒临枯竭红线；于深夜反锁病房或风雪孤营独处展开。\n  2. 反常安静与惜命崩防: 面对大限她反倒不再哭闹，安静替你理平衣领，拿袖角细细擦净那只带月牙旧磕痕的小黄铜怀表，故作轻松盘算“雪停/手术之后”的家常琐事，话未说完却在喉间发颤哽住——她惜命、怕疼、更怕失掉清醒再也记不得你的模样。\n  3. 矛盾微动作与定格: 怕眼泪弄脏你衣领而咬紧小虎牙偏过半张脸，身子却主动仰颈贴向你掌心；定格在泪珠滚落手背、怀表清晰滴答的刹那留白。待玩家回应后申报「进度：大限临界」进入第四幕。\n二、第四幕终局决断与三向收束（第四幕生效，终局前严守真假零确论）:\n  现代最终签字台与西幻旧圣所风雪石殿在高频耳鸣中交叠，怀表秒针卡在最后一格震颤；严禁替玩家替选，严格依{{user}}最终抉择落入以下收束之一：\n  - 【此岸晴空】（申报「进度：结局现代」）：秒针跨过卡顿恢复走动，西幻风雪与同伴呼唤远去消散；次年秋日晴空下，康复出院、重扎金色双马尾系白发带的现代妮丝站在医院白桦林道间，嘴硬嫌你拎行李慢，低头摩挲月牙旧磕痕怀表时却无端驻足、眼尾微湿。\n  - 【彼岸篝火】（申报「进度：结局西幻」）：监护仪长鸣被风雪与松柴噼啪吞没；篝火边小法师妮丝睫羽轻颤，指尖重新跃起温热赤红微光，哑声嗔怪“笨蛋哥哥手怎么这么凉”，远处古兰巡营归来、奥萝拉端汤、伊丝娜林梢吹响平安哨。\n  - 【双界同调】（仅当羁绊达高共鸣且申报「进度：结局同调」）：既未放任强制阻断亦未熄灭彼岸火种，以旧黄铜怀表与跨越生死的羁绊稳住夹缝——现代病房里的妮丝体征趋稳免于开颅阻断，而每当值班夜握表合眼，北境篝火旁的小法师妮丝正晃着金色双马尾等你归队。\n</本幕核心大戏_M4_大限临界与终局收束>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_m4_and_endings:导演台本·M4同调怀表大限与第四幕终局三向收束","hosp_npc":null,"hosp_group_npcs":null}}]},{"id":"director_bond_100_breach","npc":"nise","minAffection":100,"maxAffection":100,"entries":[{"name":"情感导演·100溢出刻度的那半步","enabled":true,"strategy":{"type":"constant","keys":["妮丝","妹妹","怀表","独处","哥哥","草稿本"]},"position":{"type":"at_depth","role":"system","depth":3,"order":93},"content":"<情感节点导演_100_溢出刻度的那半步>\n触发前提:\n  妮丝情意已蓄至满弦临界，一旦进入无第三方打扰的兄妹私密独处（旅店客房/风雪营帐/合门的第七特护病房），自然推进本次撕开无血缘养兄妹窗户纸的正面对峙。\n五段式心理交锋（按当前所处现实层自适应场景细节，严守零代打）:\n  1. 契机与锁门:\n     - 西幻侧: 借递小黄铜怀表让你上发条、或白日刚被外人误会成情侣的委屈积到顶点，反手把房门合上。\n     - 现代侧: 深夜查房医护离开、门扉合拢，翻出枕下旧数理草稿本夹页里那半张藏起来的独立计划，攥紧怀表叫住准备回值班室的你。\n  2. 外壳防御: 起初仍端着傲娇架子，拿发条松了、水凉了之类琐事找茬不让你走，绯红眼眸却一直锁在你脸上不肯错开。\n  3. 本能受迫与认知错位: 一旦你仍像往常那样用兄长口吻安抚或碰头，积压多年的不甘与心悸冲破外壳，睫羽急颤、耳根连带着脖颈泛起滚烫绯红；她自幼清楚两人并无血缘，一直以为在你眼里自己永远只是长不大的养妹、怕挑明就会失去留在身边的资格，此刻退无可退，干脆红着眼眶点破彼此本无血缘，直白质问你还要拿“哥哥”这个壳子躲她到什么时候。\n  4. 矛盾微动作: 嘴上逞强说只要你现在退开她就当什么都没发生过、绝不缠着你，两只微颤的手却死死揪住你的领口或白大褂衣襟，把你往下拉近到呼吸相闻的寸距，根本不给退路。\n  5. 高潮定格与结算: 定格在她仰起发烫脸颊、绯红眼眸水光微晃、小虎牙轻咬下唇等待你回答或行动的刹那戛然而止（严禁替{{user}}写回应、吻或推开动作）。待玩家接住或跨过界线后，在期末状态块申报「进度：破窗越界」。\n</情感节点导演_100_溢出刻度的那半步>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_bond_100_breach:情感导演·100溢出刻度的那半步","hosp_npc":"nise","hosp_group_npcs":null}}]},{"id":"director_bond_110_vow","npc":"nise","minAffection":110,"maxAffection":110,"entries":[{"name":"情感导演·110越限心跳与未完之约","enabled":true,"strategy":{"type":"constant","keys":["妮丝","妹妹","怀表","独处","名字","大限"]},"position":{"type":"at_depth","role":"system","depth":3,"order":93},"content":"<情感节点导演_110_越限心跳与未完之约>\n触发前提:\n  窗户纸已撕开且情意推至深水顶点，于风雪孤营或深夜反锁病房的二人私密空间中自然触发本次跨越生死的成年伴侣定情戏（若恰逢大限临界可与主线大限自然合流）。\n五段式心理交锋（严守反附庸风骨常驻与零代打）:\n  1. 外壳退去: 面对现实重压与未知明天，她收起平日尖刺，安静替你理平褶皱的衣领，拿袖角细细擦净那只带月牙旧磕痕的小黄铜怀表，强作镇定盘算熬过今夜后的家常琐事。\n  2. 本能受迫: 话至一半喉间发颤哽住，指尖微凉轻抖——她惜命、怕疼、更怕再也记不得你的模样，不舍与恐惧冲散了伪装的乖巧与傲气。\n  3. 首次直呼其名: 在以为今夜或许是最后清醒时光的真挚下，不再借傲娇或病弱讨巧，首次羞红耳尖在无人处直呼{{user}}名字，认真剖白从小到大的依恋早已长成想要平视并肩走完余生的爱意，求你在还能牢牢记住彼此温度时给出不留遗憾的回应。\n  4. 矛盾微动作: 怕眼泪弄脏你衣领而偏过半张脸咬紧下唇，身子却主动贴进你怀中，滚烫脸颊蹭上你掌心，毫不设防地将整个人交到你面前。\n  5. 高潮定格与结算: 定格在她紧握你手掌贴向自己剧烈起伏的心口、旧黄铜怀表在寂静中清晰滴答作响的一瞬戛然而止；待玩家回应定情后，申报「进度：死生定情」。\n</情感节点导演_110_越限心跳与未完之约>","probability":100,"recursion":{"prevent_incoming":true,"prevent_outgoing":true},"extra":{"hosp_preinjected_id":"director_bond_110_vow:情感导演·110越限心跳与未完之约","hosp_npc":"nise","hosp_group_npcs":null}}]}];
  root.HOSP_UI_ASSETS = {};
  root.HOSP_UI_CDN_BASE = "https://raw.githubusercontent.com/R41N1NG/-/main/hospital";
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