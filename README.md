# CATCH THAT RABBIT

**[进入游戏 · CATCH THAT RABBIT](https://sherwinjing.github.io/wanxiang-gallery/)**

在标题页点「开始游戏」或按回车键进入红画室，也可先打开「玩法说明」查看四关提示。无需登录或安装。请用支持 WebGL 2 的浏览器打开。首次加载模型可能需要一分钟左右。进入红画室后，点击鱼缸或按空格观察水面。

从[红画室](https://sherwinjing.github.io/wanxiang-gallery/red-studio/)的鱼缸潜入《万相回旋》。按住前进，跟着电光蓝兔绕厅跑。兔子跳开后，脚印才睁眼。它第一次回头后，地板逐渐变成镜面，圆点从脚边升起。

墙上的漩涡睁眼时，跟着兔子走进触手丛。兔子在半空碎开，一道蓝色波纹从它身上漫过整个展厅。触手把玩家甩向天花板正中央，三层花瓣交错旋转，露出通往下一间的出口。镜头在花心翻转一圈，视野拉开再收回。跟着蓝釉陶兔落到[《瓶与瓶之间》](https://sherwinjing.github.io/wanxiang-gallery/between-vessels/)的起点。开启减少动态效果可跳过翻转。

南瓜的点列和墙顶的网纹参考[草间弥生的南瓜绘画](https://www.davidzwirner.com/exhibitions/2023/exceptional-works-yayoi-kusama)。四朵花参考[《I Spend Each Day Embracing Flowers》](https://www.davidzwirner.com/exhibitions/2023/yayoi-kusama-i-spend-each-day-embracing-flowers/press-release)。运行时重塑原场景的网格。兔子碎片保留原有贴图，聚向顶心后，花瓣和出口也变成电光蓝、玫红和薄荷绿。

[单独试玩第二关《万相回旋》](https://sherwinjing.github.io/wanxiang-gallery/gallery.html) · [Fork 这个项目](https://github.com/SherwinJing/wanxiang-gallery/fork)

## 操作

转动视角可以自由探索。走上侧桥后，箭头会朝中央展台依次亮起。沿箭头走回展台，面向兔子按住前进，就能继续追逐。

落到陶盘后重新按前进键开始走动。空格跳跃，Q 翻转重力，E 定住移动平台。靠近陶印就能自动拾取。详见[第三间操作说明](./between-vessels/README.md)。

| 操作 | 按键 |
| --- | --- |
| 移动 | WASD、方向键或触屏方向按钮 |
| 加速 | 按住 Shift |
| 跳跃 | 空格 |
| 环视 | 鼠标或拖动画面 |
| 提前结束旋转 | 缠住后按空格或点画面 |
| 暂停 | Esc，点播放图标继续 |
| 减少动态 | 选择暂停图标，或在系统设置中启用减少动态效果 |

收齐两枚陶印后，走进白色漩涡，穿过瓶颈进入[《四墙成画》](https://sherwinjing.github.io/wanxiang-gallery/between-vessels/four-walls/)。点击几何兔，跟随蓝兔穿过两间展厅。先寻找朝向不同的兔子，按大小排列，再记住亮灯顺序，转动画板拼好蓝兔。每解开一处谜题，一件家具就会飞到墙边。最后站进玻璃架下的金圈，抬头点亮蓝兔，让 4096 只兔子拼成一幅画。

第四关可按住鼠标拖动环视，按 L 切换自由环视，Esc 释放鼠标。用 WASD 或方向键走动，按住 Shift 加速。手机可以同时用左手摇杆走动、右手滑动转头。点「带路」或按 F 前往下一件展品，点灯泡或按 H 获取提示。详见[第四关操作说明](./between-vessels/README.md#四墙成画)。

通关后，点「返回首页」回到标题页，或点「重玩本关」再次挑战第四关。点「欣赏画作」可继续在展厅走动。右上角的小旗可以重新打开通关界面。

## 配乐

红画室沿用[六八拍主题](./red-studio/源文件/追兔配乐.js)。进入《万相回旋》时，木琴和切分低音用 1.45 秒接过旋律。穿过花心时，用 1.95 秒换到《瓶与瓶之间》的陶铃和弦乐。穿过瓶口时，钢琴和拨弦用 1.7 秒接过旋律。背景音乐在首次操作后播放，静音选择随玩家进入下一间。

[播放器](./between-vessels/music.js)只在最外层页面切换循环曲。两首新曲以 MP3 数据保存在同目录的 `gallery.score.js` 和 `vessels.score.js` 中，离线试玩需保留这两个文件。第三间的跳跃、翻转和拾取音效仍由原游戏触发。

## 本地运行

在仓库根目录运行下面的命令，用支持 WebGL 2 的浏览器打开[完整路线](http://localhost:8000/)或[单独进入展厅](http://localhost:8000/gallery.html)。离线试玩可直接打开根目录的 `index.html`。

```sh
python -m http.server 8000
```

## 从这里改起

| 文件或函数 | 修改内容 |
| --- | --- |
| [gallery.html](gallery.html) 和 [万相衔接.js](red-studio/源文件/万相衔接.js) | 无字控件、重玩和单向出口 |
| [花心出口.js](red-studio/源文件/花心出口.js) 和 [game.js](between-vessels/game.js) | 预载陶盘，穿过花心后交接镜头、音效和输入 |
| [roam-rabbit.js](roam-rabbit.js) 中的 `createRabbitWalker` | 兔子的路径选择、停顿和跳跃 |
| `canStand` 和 `step` | 玩家通行范围、移动速度和跳跃 |
| `grab`、`swing` 和 `throwUp` | 触手缠绕、第一人称回旋和上抛 |
| `vertex` 和 `frag` | 模型摆动、外墙眼睛、灯光和传送门效果 |
| [porcelain-eye.bin](./porcelain-eye.bin)、`floatEye` 和 `porcelainEye` | 扇叶前的四只大眼和船上的五只小眼共用一件 V2Fun 陶瓷眼模型。Blender 减面后保留 3,200 个三角面。着色器控制眨眼、上下晃动和眼珠追视。 |
| `models` 和 `rabbitAssets` | 场景、纹理和兔子模型的加载 |

修改展厅代码或素材后，运行 `python red-studio/源文件/打包万相.py` 重建离线版。若分片名称变动，同时更新加载函数。穿过天花板中央的花心时，最外层页面的 `window` 收到一次 `gallery:portal` 事件，`event.detail` 含玩家的 `x`、`y`、`z`。

## 提交修改

在自己的 Fork 中创建分支并提交修改。希望把改动合并回展厅时，向本仓库的 `main` 分支提交 Pull Request。请附上修改范围和测试方式，视觉改动可以附截图。

## 许可证

项目代码和文档按 [MIT 许可证](LICENSE) 开源。兔子模型、三维几何、纹理及其他美术素材沿用各自的授权。另行使用或分发素材时，请确认相应授权。
