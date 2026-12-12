# 万相回旋

本分支包含[红画室](./red-studio/)和《万相回旋》。从红画室的鱼缸潜入展厅，跟上回头等你的波点兔。它钻过右边的触手丛，紧跟它的玩家会被卷起，甩向天花板正中央。花心打开后，玩家从六道圆环中穿过。下一间接入前，出口显示对勾，重玩只回到展厅起点。

[主分支线上展厅](https://sherwinjing.github.io/wanxiang-gallery/) · [Fork 这个项目](https://github.com/SherwinJing/wanxiang-gallery/fork)

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | WASD、方向键或触屏方向按钮 |
| 加速 | 按住 Shift |
| 跳跃 | 空格 |
| 环视 | 鼠标或拖动画面 |
| 提前结束旋转 | 缠住后按空格或点画面 |
| 暂停 | Esc，点播放图标继续 |
| 减少动态 | 选择暂停图标，或在系统设置中启用减少动态效果 |

## 本地运行

在仓库根目录运行下面的命令，用支持 WebGL 2 的浏览器打开[完整路线](http://localhost:8000/red-studio/)或[单独进入展厅](http://localhost:8000/)。离线试玩可直接打开 `red-studio/index.html`。

```sh
python -m http.server 8000
```

## 从这里改起

| 文件或函数 | 修改内容 |
| --- | --- |
| [index.html](index.html) 和 [万相衔接.js](red-studio/源文件/万相衔接.js) | 无字控件、重玩和单向出口 |
| [roam-rabbit.js](roam-rabbit.js) 中的 `createRabbitWalker` | 兔子的路径选择、停顿和跳跃 |
| `canStand` 和 `step` | 玩家通行范围、移动速度和跳跃 |
| `grab`、`swing` 和 `throwUp` | 触手缠绕、第一人称回旋和上抛 |
| `vertex` 和 `frag` | 模型摆动、外墙眼睛、灯光和传送门效果 |
| `models` 和 `rabbitAssets` | 场景、纹理和兔子模型的加载 |

修改展厅代码或素材后，运行 `python red-studio/源文件/打包万相.py` 重建离线版。若分片名称变动，同时更新加载函数。穿过天花板中央的花心时，最外层页面的 `window` 收到一次 `gallery:portal` 事件，`event.detail` 含玩家的 `x`、`y`、`z`。

## 提交修改

在自己的 Fork 中创建分支并提交修改。希望把改动合并回展厅时，向本仓库的 `main` 分支提交 Pull Request。请附上修改范围和测试方式，视觉改动可以附截图。

## 许可证

项目代码和文档按 [MIT 许可证](LICENSE) 开源。兔子模型、三维几何、纹理及其他美术素材沿用各自的授权。另行使用或分发素材时，请确认相应授权。
