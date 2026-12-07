# Loop Room · DeepSeek Harness 预览

浏览器负责 Web Audio、星环和按小节执行的操作。Node 服务接收编排摘要和一句音乐指令，通过 Cordis 加载 DeepSeek Harness 的 `SystemPrompt`、`ToolsService`、原生工具执行器，以及本仓库的音乐插件。服务只生成编排计划，演奏状态归当前标签页所有。

## 试玩

需要 Node.js 24.9 或更高版本。

```sh
npm ci
npm test
npm start
```

打开 http://127.0.0.1:3000/ ，开始自由演奏，在「指令台」输入「镲片密一点，旋律别动」，听到变化后输入「还原上次换轨」。也可以输入「通鼓对答推进」。无模型密钥时界面显示「本地指令」，只识别内置短句。真实模型模式从服务端环境读取 `DEEPSEEK_API_KEY`，重启进程后生效。`DEEPSEEK_MODEL` 可覆盖默认模型 `deepseek-v4-flash`。模型超时、参数错误和需要澄清的回答都会反馈给用户。

默认监听本机。`HOST`、`PORT` 控制监听地址，反向代理可用 `LOOP_ROOM_ORIGIN` 指定浏览器的完整源。带付费模型密钥的服务适合本地或带身份验证的私有预览。GitHub Pages 仍可独立运行音乐界面，调用指令台需要同源 API 或反向代理。

## 音乐工具

| 工具 | 参数 | 效果 |
| --- | --- | --- |
| `loop_room_density` | `family` 为 kick / snare / hat / perc，`direction` 为 denser / sparser | 用相同 seed 比较当前声部的每小节击打次数，从同类鼓型中选一个，下一小节替换；保存该轨原音型供还原。 |
| `loop_room_build` | `style` 为 cycle / roll / tom / prism / skip | 排入两小节推进和对应落点。 |
| `loop_room_undo` | 空对象 | 还原最近一次已入拍且仍在轨上的指令换型。 |

换型沿用手动换轨和新手引导的 `replaceLayer`。若同类声部有多条可编辑轨道，先选中一条再发指令。服务每次接受一个完整动作。当前版本没有批量编排或跨设备控制。

## 接入其他 agent

插件遵循 `dsh-gui-bridge` 使用的 bundle 结构，入口为 `harness/plugin.js`，补丁为 `cordis.patch.yml`。本分支锁定并测试了 DSH 工具运行时 0.2.2-rc.5。在 DSH profile 中可按 Git 分支安装：

```sh
dsh plugin --profile desktop add "git+https://github.com/NorthBlizzard/loop-room.git#preview/deepseek-harness"
```

具备同源页面访问能力的宿主可以使用以下交接方式：

1. 从用户正在演奏的标签页调用 `window.loopRoomMusic.capture()`，保存返回的 `ticket` 和 `snapshot`。
2. 在 DSH 调用一个音乐工具，并把 `snapshot` 与表格中的参数一起传入。其他框架也能向 `POST /api/v1/plan` 发送 `{snapshot,call:{name,args}}`，或向 `POST /api/v1/interpret` 发送 `{snapshot,text}`。工具本身返回 plan，HTTP 成功响应为 `{plan}`；需要澄清时为 `{clarification}`。
3. 在同一标签页调用 `window.loopRoomMusic.commit(ticket, plan)`。已使用的票据、更新后的快照或被替换的轨道会使旧计划失效。新指令必须重新获取快照。推进和换轨按本地音频时钟入拍。

单独安装插件即可根据快照生成计划。对某个正在播放的标签页执行计划，需要宿主完成上面的交接。接口版本和工具参数可从 `GET /api/v1/capabilities` 读取。插件加载不会给其他 agent 自动配对用户的浏览器。

## 验证

`npm test` 启动真实的 Cordis 容器、DSH 执行器和 HTTP 服务，测试规则指令、直接工具调用、参数校验、同类多轨和 provider 错误。模型协议测试使用固定的模拟响应。
