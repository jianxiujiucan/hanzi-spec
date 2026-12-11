# hanzi-spec

本包的部首数据依据教育部、国家语委于 2009 年发布的 **GF 0011—2009《汉字部首表》**（201 个主部首）及 **GF 0012—2009《GB 13000.1 字符集汉字部首归部规范》** 整理与归部，为汉字提供更加规范、统一、可靠的部首查询结果。

## 部首规范示例

依据 GF 0012—2009 归部时，部分汉字的部首与常见库采用的康熙归部结果不同，例如：

| 字 | 本包（GF 0012） | 常见库（康熙） |
| - | ----------- | ------- |
| 初 | 衤 | 刀 |
| 事 | 一 | 亅 |
| 曲 | 丨 | 曰 |

## 安装

```bash
npm install hanzi-spec
```

需要 Node.js 18 或更高版本。ESM 与 CommonJS 均可使用。

## 使用

```js
import { getCharInfo } from 'hanzi-spec';

const info = await getCharInfo('重');
console.log(info);
```

```js
const { getCharInfo } = require('hanzi-spec');

getCharInfo('好').then(console.log);
```

返回结构：

```js
{
  char: '重',
  pinyin: ['zhòng', 'chóng'],
  strokes: ['M 535 234 Q ...', 'M 492 416 Q ...'],
  medians: [[[541, 792], [493, 780]]],
  strokeCount: 9,
  structure: '独体结构',
  words: ['保重', '笨重', '比重'],
  radical: '里',
  explanation: '...'
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `pinyin` | `string[]` | 全部读音，小写、带声调 |
| `strokes` | `string[]` | 按书写顺序排列的 SVG path `d` 属性值 |
| `medians` | `[number, number][][]` | 每一笔的动画中线坐标，供内置笔顺动画使用 |
| `strokeCount` | `number` | 笔画数，始终等于 `strokes.length` |
| `structure` | `string` | 汉字结构，如“左右结构” |
| `words` | `string[]` | 包含该字的词组，已去重 |
| `radical` | `string` | 部首，优先使用项目中的 `部首.json` |
| `explanation` | `string` | 该单字的释义；源数据缺少单字释义时为空字符串 |

`strokes` 和 `medians` 使用 Hanzi Writer 的 `1024 × 1024` 坐标系，Y 轴向上。一个 path 对应一笔，可直接生成 SVG：

```js
const paths = info.strokes
  .map((d) => `<path d="${d}" fill="#333" />`)
  .join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><g transform="scale(1, -1) translate(0, -900)">${paths}</g></svg>`;
```

输入必须是一个 Unicode 字符。参数类型错误或字符数量不正确会抛出异常；未收录的字符返回 `null`。有字但某项没有数据时，对应字段返回空数组、空字符串或 `0`。

查询是异步的，因为数据按 100 字分片、按需加载。加载过的分片会缓存，每次返回独立副本，修改结果不会污染后续查询。

## 笔顺动画

包内提供基于原生 SVG 和 Web Animations API 的笔顺动画。该功能用于浏览器环境，普通数据查询仍支持 Node.js。

先在 HTML 中添加容器和控制按钮：

```html
<div id="character"></div>
<button id="play" type="button">播放笔顺</button>
<button id="loop" type="button">循环播放</button>
```

然后创建动画：

```js
import { createCharacterAnimation } from 'hanzi-spec';

const animator = await createCharacterAnimation('#character', '重', {
  width: 300,
  height: 300,
  padding: 5,
  strokeColor: '#333333',
  outlineColor: '#dddddd',
  showOutline: true,
  strokeAnimationSpeed: 1,
  delayBetweenStrokes: 200,
});

document.querySelector('#play').addEventListener('click', () => {
  animator.animateCharacter();
});

document.querySelector('#loop').addEventListener('click', () => {
  animator.loopCharacterAnimation();
});
```

动画控制方法：

```js
await animator.animateCharacter();  // 播放一次，等待播放结束
animator.loopCharacterAnimation(); // 循环播放
animator.pauseAnimation();         // 暂停
animator.resumeAnimation();        // 继续
animator.showCharacter();          // 停止动画并显示完整汉字
animator.hideCharacter();          // 停止动画并隐藏已书写笔画
animator.destroy();                // 移除 SVG 并释放动画资源
```

`target` 可以是 CSS 选择器或 DOM 元素。再次调用播放方法会从头播放；显示、隐藏或销毁动画会停止当前播放。

## 重新生成数据

数据源包不会随本项目安装。只有需要更新部首表或重新生成全部离线数据时，才临时安装它们：

```bash
npm install --no-save --package-lock=false cnchar@3.2.6 cnchar-data@1.1.0 cnchar-poly@3.2.6 cnchar-radical@3.2.6 cnchar-words@3.2.6 hanzi-writer-data@2.0.1
npm run build:data
npm test
npm prune --package-lock=false
```

最后一条命令会移除临时安装的数据源包。日常使用、测试和打包均不需要安装这些依赖。

## 自动发布

项目提供基于 Trusted Publishing 的 GitHub Actions 工作流。配置方法和版本发布步骤见 [docs/publishing.md](./docs/publishing.md)。

## 数据来源与许可

- 读音、结构、组词及备用部首：cnchar 及对应插件。
- 单字释义：cnchar-data，仅提取单字段，不包含其在线请求功能。
- 笔顺与中线：hanzi-writer-data / Make Me a Hanzi。

详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 和 `licenses` 目录。

注意：上游 `cnchar-explain` 资源以词条释义为主，并未为每个字提供单字释义。本包不会把其他词条的释义冒充单字释义，因此部分字的 `explanation` 会为空字符串。
