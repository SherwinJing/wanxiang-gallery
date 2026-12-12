# 万相回旋

一个可在浏览器里漫游的第一人称三维展厅。场景包含环形回廊、悬浮传送门、会眨眼的壁画、自主漫游的兔子和可抓住的触角。

[打开展厅](https://sherwinjing.github.io/wanxiang-gallery/) · [Fork 这个项目](https://github.com/SherwinJing/wanxiang-gallery/fork)

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | W、A、S、D |
| 加速 | 按住 Shift |
| 跳跃 | 空格 |
| 环视 | 鼠标 |
| 抓住触角 | 面向传送门右侧的红色触角，提示出现时按 E 或点击 |
| 暂停 | Esc |

## 本地运行

Fork 后克隆你自己的仓库，在仓库根目录运行下面的命令，然后用支持 WebGL 2 的浏览器打开 [本地预览](http://localhost:8000/)。页面通过 HTTP 读取模型文件。项目使用静态 HTML 和 JavaScript，运行本地预览只需要 Python 3。

```sh
python -m http.server 8000
```

## 从这里改起

| 文件或函数 | 修改内容 |
| --- | --- |
| [index.html](index.html) | 界面、按钮和操作提示 |
| [roam-rabbit.js](roam-rabbit.js) 中的 `createRabbitWalker` | 兔子的路径选择、停顿和跳跃 |
| `canStand` 和 `step` | 玩家通行范围、移动速度和跳跃 |
| `grab` 和 `swing` | 触角触发条件和回旋轨迹 |
| `vertex` 和 `frag` | 模型摆动、外墙眼睛、灯光和传送门效果 |
| `models` 和 `rabbitAssets` | 场景、纹理和兔子模型的加载 |

模型和纹理作为静态素材加载。文件名或分片变动时，也要同步更新对应加载函数。

## 提交修改

在自己的 Fork 中创建分支并提交修改。希望把改动合并回展厅时，向本仓库的 `main` 分支提交 Pull Request。请附上修改范围和测试方式，视觉改动可以附截图。

## 许可证

项目代码和文档按 [MIT 许可证](LICENSE) 开源。兔子模型、三维几何、纹理及其他美术素材沿用各自的授权。另行使用或分发素材时，请确认相应授权。
