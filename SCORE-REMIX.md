# Loop Room 曲谱 Remix 实验

下载本分支的 `index.html`，用支持 Web Audio 的浏览器打开，点击 **Jingle Bells Remix**。演奏途中可以点唱片加入声部、换贝斯、开推进、调整 BPM。点「曲谱」可以换歌、移调、静音原旋律，或指定小节修改和弦。MP3 是浏览器实录，一轮约 34 秒，第五小节附近换贝斯、加入琶音并启动推进。[实录](examples/jingle-remix.mp3)

## 哪些信息需要分别保存

| 信息 | 这个版本的表示 | Remix 时的行为 |
|---|---|---|
| 旋律 | 音符起点、时值、相对原调主音的半音偏移（含八度） | 换伴奏和重配和弦时音程保持。整体移调时统一加半音数 |
| 和声 | 每小节的相对根音和和弦性质；谱面标注优先；保留和弦来源 | 贝斯、和弦层、琶音读同一小节。改变和弦性质可以听见三音变化 |
| 节奏 | 4/4，每小节 16 格，休止为空白，延音线合并 | 所有声部共用 Transport。BPM 改变拍子的实际秒数，Swing 可主动改变律动 |
| 编排 | 原有各层的型、音色、种子和混音状态，另存曲谱、调位和旋律静音状态 | 项目中的四个场景可在本次会话切换。最后一次成功导入的谱可在同浏览器重新载入 |

Jingle Bells 使用通行副歌的自录简化旋律，配了 C、F、G7 的伴奏；另一个内置例子是八小节的《两只老虎》。在 Jingle Bells 第一小节把 C 改成 Am，连续三个 E 仍是 E，原先作为 C 大三和弦三音的 E，现在成为 A 小三和弦的五音。再整体升两个半音，这三个音都成为 F♯，伴奏同步移到 Bm。两种操作对应独立的数据，不用重写 loop。[Jingle Bells](examples/jingle-bells.musicxml) · [两只老虎](examples/frere-jacques.musicxml)

## 输入路线比较

| 来源 | 可以直接取得什么 | 主要缺口和处理方法 |
|---|---|---|
| MusicXML / 压缩 MXL | 音名与八度、升降号、谱面时值、拍号、声部；部分谱含结构化和弦 | 优先入口。原谱没有标和弦时给建议并允许编辑。多声部、反复记号和弱起需要选部、展开和定位。原型直接接收未压缩的单声部 MusicXML |
| 标准 MIDI | 每轨 note-on/off、音高与时钟刻度；有时有速度、调号、拍号 | 同音高并不携带和弦功能，主旋律也未必在第一轨。导入时选轨、确认调号，以原始 ticks 求起点和时值。此版使用房间速度，要求音符精确落在网格上 |
| ABC、LilyPond、MEI | 数字谱中已有音高与节奏。ABC 可含行内和弦，LilyPond 可含独立旋律变量 | 适合在线收谱。用对应格式解析器或可信的离线转换器，保留原文件、版本、编配署名和许可，转换为同一份旋律与和弦表 |
| 图片、扫描 PDF | 扫描图上可见音符、谱号、小节线 | 采用 Audiveris 一类 OMR 导出 MusicXML，再核对附点、连线、升降记号和反复。成本主要在校订。电子 PDF 也应先找对应的排版源文件 |
| 单人哼唱、独奏 WAV | 可估计基频序列、起音与静音 | 可选 YIN/pYIN 加 onset 检测，再让人指定首拍、拍速、弱起和连音。从频率轨迹到可演奏谱还需切音、对齐和校订 |
| 完整混音 | 可估计节拍候选、色度或多音符候选 | 鼓干扰起音，和弦音容易进入旋律轨，混响影响音尾。可用 Basic Pitch 做可编辑转录草稿。产品入口应让人试听、纠正和确认，再保存为谱 |

[MusicXML 音符](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/note/) · [MusicXML 和弦](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/harmony/) · [Tonejs/Midi](https://github.com/Tonejs/Midi) · [abcjs](https://docs.abcjs.net/) · [MEI](https://music-encoding.org/guidelines/v5/content/introduction.html) · [Audiveris](https://audiveris.github.io/audiveris/) · [pYIN](https://librosa.org/doc/0.11.0/generated/librosa.pyin.html) · [Basic Pitch](https://github.com/spotify/basic-pitch)

## 实际查谱与导入

我从 Mutopia 取得了 Stephen Foster《Old Folks at Home》的 LilyPond 源谱及发布的 MIDI。谱内把主题高声部明确命名为 TemaMainVoice，开头四小节已经包含可直接读取的音名与时值。吉他编配在该声部也写了双音。我为这份示例选取双音的上方音、保留原始起音和时值、去掉伴奏，制成 A 大调单旋律 MusicXML。这个文件不带和弦，导入后可试听系统建议，再自行改和弦。这是一次定向取谱和人工选部，可按源谱复核。[导入样本](examples/old-folks-at-home.musicxml) · [固定版本源谱](https://github.com/MutopiaProject/MutopiaProject/blob/2144afd6f52d56c5b6995b8b589ef1268b3139f0/ftp/FosterSC/oldfolks/oldfolks.ly) · [发布的 MIDI](https://www.mutopiaproject.org/ftp/FosterSC/oldfolks/oldfolks.mid)

该四小节改编继承 CC BY-SA 3.0。作曲 Stephen C. Foster，吉他编配 W. L. Hayden（1881），数字制谱 Louie van Bommel（2009），来源 Mutopia。源谱 SHA-256 为 `6a50b4b00825c9737634ae6815d3933ebb9753bcfb3608ce5b86a50f424fc69a`。[许可](https://creativecommons.org/licenses/by-sa/3.0/)

另外核对了两个候选。Mutopia《Silent Night》源谱是 3/4，正好揭示当前 4/4 房间的限制。music21 仓库中一份 Jingle Bells 的 NoteWorthy 文件含有独立的数字编配版权声明。本分支的 Jingle Bells 采用自行录入的副歌与简化和弦。后续采集器宜先按曲名与别名检索，再按**具体谱本**记录来源、版本、许可、主旋律轨、是否弱起及人工改动。可优先处理发布方提供的谱面直链或仓库固定版本。[Silent Night 源码](https://github.com/MutopiaProject/MutopiaProject/blob/2144afd6f52d56c5b6995b8b589ef1268b3139f0/ftp/GruberFX/stille-nacht/stille-nacht.ly) · [NoteWorthy 文件](https://github.com/cuthbertLab/music21/blob/master/music21/noteworthy/jingle_v175.nwc)

## 怎样给没有和弦的旋律配伴奏

单声部旋律通常容许多种和声解释。原型分别统计各音在每小节占用的时值，对小节起点和第三拍加权，在当前大调或自然小调的六个候选三和弦中评估和弦音覆盖量。并列时按固定候选顺序选择。跨小节长音按各自覆盖的部分计分。用户可以改某一小节，场景会保存这份编辑。在界面上，谱面和弦、建议和弦、编辑后的和弦有不同标记。

这个方法成本低且可解释，但每小节独立决策，容易漏掉属到主的终止、同小节两次换和弦、借用和弦和经过和弦。下一步可按拍给出候选，用动态规划为整个乐句综合计分，加入和弦转换成本、乐句终止和低音运动；已有人工和弦可锁定为约束。若有参考伴奏轨，还可用低音与长时值和弦音做证据。用户选定替代和弦后保留原旋律，允许听到刻意的和声张力。

## 实现边界与验证方法

- 原型接收 1 MB 以内的 MusicXML 或 MIDI。MusicXML 支持完整 4/4 小节、大调／自然小调、六种原位和弦、休止、临时升降、延音线；每首最多 256 小节。弱起可在首小节前补休止并补齐尾小节。MIDI 支持 PPQ 类型 0/1、选择单音轨、跨小节长音、手动调号和自动配和弦。MIDI 使用音符事件，不读取踏板、弯音与速度曲线。录音、PDF、LilyPond 等通过前述独立路线转换后接入。
- MIDI 选轨后按音符的结束时间向上补齐最后一小节。需要保留整小节尾休止、音符拼写或作曲者指定的和弦时，优先用 MusicXML。支持内的谱按精确十六分格读取，遇到三连音、自由演奏微时值、变拍，请先在谱面编辑器中处理。下一版可将传统 loop 的 16 步映射到高分辨率有理数拍位，同时保留曲谱原始分母和小节边界。
- 浏览器保存最后一次导入的旋律原稿，场景保存本次会话的编排。把实录和文件放在同一分支，便于对照。录音未做听众辨识实验或跨设备延迟测量，本文也没有用标注数据集对音频模型排名。
- 下一阶段可用一组带弱起、重复、同小节换和弦、三连音和调外音的配对曲谱做验收。符号输入逐音比较音程、起点、时值与循环长度；换鼓、换贝斯前后应完全一致。对单音音频另测带容差的音高与起音准确率，并记录人工校对时间。自动配和弦需同时记录参考进行命中率和音乐人可接受的替代配法。
