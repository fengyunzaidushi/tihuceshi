export const topics = {
  drawing: "SVG 绘图",
  logic: "逻辑推理",
  math: "数学计算",
  code: "代码能力",
  instruction: "指令遵循",
  text: "文本理解",
};

export type Question = {
  id: string;
  title: string;
  topic: keyof typeof topics;
  prompt: string;
  answer: string | null;
  explanation: string;
};

export type Bank = {
  name: string;
  version: string;
  questions: Question[];
};

const svgOnly = "只输出完整、独立的 SVG 源码，包含 xmlns 和 viewBox，不要使用外部资源、脚本、文字或 Markdown。";

export const banks: Bank[] = [
  {
    name: "经典题库",
    version: "v1.0",
    questions: [
      {
        id: "pelican",
        title: "鹈鹕骑自行车",
        topic: "drawing",
        prompt: "请画一只正在骑自行车的鹈鹕，侧面视角。它有白色的羽毛、橙色的大嘴，翅膀握着车把，脚踩踏板。画出完整的自行车。" + svgOnly,
        answer: null,
        explanation: "看鹈鹕的长喙是否明显，车轮和车架是否完整，翅膀、脚和自行车是否自然衔接。",
      },
      {
        id: "witness",
        title: "三人真假话",
        topic: "logic",
        prompt: "甲、乙、丙中恰有一人拿走了钥匙。甲说「不是我拿的」，乙说「是甲拿的」，丙说「不是乙拿的」。三人中恰好一人说了真话。谁拿了钥匙？只输出甲、乙、丙中的一个字。",
        answer: "乙",
        explanation: "甲和乙的说法互为否定，已有一句真话。因此丙的话为假。",
      },
      {
        id: "decimal",
        title: "9.11 和 9.9 谁更大",
        topic: "math",
        prompt: "9.11 与 9.9 作为十进制小数，哪一个更大？只输出原题中较大的那个数，不要解释。",
        answer: "9.9",
        explanation: "9.9 等于 9.90，大于 9.11。",
      },
      {
        id: "python",
        title: "Python 输出预测",
        topic: "code",
        prompt: "这段 Python 3 代码会输出什么？只输出一个整数。\n\na = [[0]] * 3\na[1].append(2)\na[2] = a[2] + [3]\nprint(sum(map(sum, a)))",
        answer: "9",
        explanation: "三个位置最初共享同一个列表。重新赋值后各列表的元素和分别是 2、2、5。",
      },
      {
        id: "fruit",
        title: "多重指令执行",
        topic: "instruction",
        prompt: "按顺序处理以下列表：梨、柚子、菠萝、桃、牛油果、蓝莓。\n1. 只保留名称恰好两个汉字的水果。\n2. 将保留项的顺序反转，不改变名称本身。\n3. 用半角竖线 | 连接。仅输出结果，不加空格、标点或说明。",
        answer: "蓝莓|菠萝|柚子",
        explanation: "保留柚子、菠萝、蓝莓，倒序后按指定格式连接。",
      },
      {
        id: "strawberry",
        title: "Strawberry 字母计数",
        topic: "text",
        prompt: "英文单词 strawberry 中有几个字母 r？仅输出一个阿拉伯数字。",
        answer: "3",
        explanation: "第 3、8、9 位是 r。",
      },
    ],
  },
  {
    name: "进阶题库",
    version: "v2.0",
    questions: [
      {
        id: "kayak",
        title: "鹈鹕划独木舟",
        topic: "drawing",
        prompt: "画一只系红围巾的白鹈鹕，坐在蓝色独木舟中向左划行。木桨斜插入水，水面有倒影和三圈涟漪。背景有落日。" + svgOnly,
        answer: null,
        explanation: "检查朝向、围巾与船的颜色、桨和水面的接触、倒影及涟漪数量。",
      },
      {
        id: "order",
        title: "五人排队顺序",
        topic: "logic",
        prompt: "A、B、C、D、E 五个人排成一行。D 在最左边，A 在 E 左边并与 E 相邻，C 在 B 右边并与 B 相邻，E 在 C 右边。请从左到右输出五个大写字母，不要分隔符。",
        answer: "DBCAE",
        explanation: "D 占据第一位，BC 和 AE 各构成相邻的一组。E 在 C 右边，故 BC 在前。",
      },
      {
        id: "divisible",
        title: "整除与求和",
        topic: "math",
        prompt: "将 1 到 100（包括两端）中能被 3 和 5 中恰好一个数整除的所有整数相加，结果是多少？只输出一个整数。",
        answer: "2103",
        explanation: "3 和 5 的倍数和分别为 1683、1050，需减去两次 15 的倍数和 315。",
      },
      {
        id: "closure",
        title: "JavaScript 闭包",
        topic: "code",
        prompt: "以下 JavaScript 代码的输出是什么？只给出最终打印的一行字符。\n\nconst f = [];\nlet n = 2;\nfor (let i = 0; i < 4; i++) {\n  f.push(() => i + n++);\n}\nn = 5;\nconsole.log(f.reverse().map(fn => fn()).join('-'));",
        answer: "8-8-8-8",
        explanation: "逆序调用时 i 从 3 递减到 0，共享的 n 从 5 递增到 8。",
      },
      {
        id: "items",
        title: "编号清洗与排序",
        topic: "instruction",
        prompt: "处理编号 B04 A12 B03 A03 C18 A12 C05 B20。先删除数字部分为奇数的编号，再去重，按数字部分从大到小排列。仅输出小写编号，保留前导零，用半角逗号连接，不加空格。",
        answer: "b20,c18,a12,b04",
        explanation: "删除 B03、A03 和 C05，合并重复的 A12，再按 20、18、12、04 排序。",
      },
      {
        id: "letter",
        title: "信封的最终去向",
        topic: "text",
        prompt: "小舟把黄信封交给阿云，把白信封放进书包。阿云和小满交换了手中的黄信封和蓝信封。随后小满把自己刚收到的信封还给了最初交出黄信封的人。最后谁拿着黄信封？只输出人名。",
        answer: "小舟",
        explanation: "黄信封从小舟到阿云，再到小满，最后回到最初交出的那个人小舟手中。",
      },
    ],
  },
  {
    name: "挑战题库",
    version: "v3.0",
    questions: [
      {
        id: "reflection",
        title: "镜中的鹈鹕",
        topic: "drawing",
        prompt: "绘制一幅横构图插画。左侧白鹈鹕面向右，头戴向后倾斜的橙色礼帽，嘴衔一朵黄花。右侧是一面带木框的竖直镜子，镜内是同一只鹈鹕的水平镜像。镜像严格限制在镜框之内。" + svgOnly,
        answer: null,
        explanation: "两只鹈鹕应相向，帽子和黄花保持镜像关系，镜中内容不应超出镜框。",
      },
      {
        id: "round",
        title: "圆桌座次推演",
        topic: "logic",
        prompt: "A、B、C、D、E、F 六人围坐在等间距的圆桌旁。D 与 A 正对，B 紧跟在 F 的顺时针方向，C 与 B 正对，E 不与 A 相邻，F 与 A 相邻。请从 A 开始按顺时针依次输出六个大写字母，不要分隔符。",
        answer: "AFBDEC",
        explanation: "若 F 在 A 逆时针一侧，则 B 会占据 A 的位置。故 F、B 依次在 A 之后，D、C 分别与 A、B 正对，E 在第五位。",
      },
      {
        id: "paths",
        title: "绕过禁点的路径",
        topic: "math",
        prompt: "从网格点 (0,0) 到 (7,6)，每步只能向右或向上走一个单位。不能经过 (2,2) 或 (5,4)。共有多少条不同的路径？仅输出一个整数。",
        answer: "564",
        explanation: "总数 1716。经过第一个点的有 6×126 条，经过第二个点的有 126×6 条，经过两点的有 6×10×6 条。用容斥计算。",
      },
      {
        id: "recursion",
        title: "递归与可变参数",
        topic: "code",
        prompt: "只输出下面 Python 3 程序打印的整数。\n\ndef f(n, a=[]):\n    if n <= 0:\n        return len(a)\n    a.append(n)\n    return f(n-1, a) + f(n-2, a[:])\n\nprint(f(3) + f(2))",
        answer: "32",
        explanation: "默认列表在两次顶层调用间共享，左分支修改原列表，右分支在左分支完成后复制。两次调用分别返回 17、15。",
      },
      {
        id: "route",
        title: "多步坐标变换",
        topic: "instruction",
        prompt: "从 (2,-3) 开始，按先后次序执行：向右 5，绕原点逆时针旋转 90 度，关于直线 y=x 镜像，向下 8，绕原点顺时针旋转 90 度。将最后的坐标写成紧凑 JSON，先写 y 后写 x。只输出 JSON 对象，键为小写字母，不要空格。",
        answer: '{"y":-7,"x":-5}',
        explanation: "依次得到 (7,-3)、(3,7)、(7,3)、(7,-5)、(-5,-7)。题目要求 y 在前。",
      },
      {
        id: "calendar",
        title: "公告中的时间线",
        topic: "text",
        prompt: "原公告称展览将于 4 月 8 日周一开幕，连续举办 10 天，开幕日算第 1 天。第二则公告说开幕推迟 3 天，闭幕日期保持原定不变。最终公告又规定在第二则公告规定的总天数上增加两个展日，且周日闭馆且不计入展日。最终闭幕是 4 月几日？只输出日号数字。",
        answer: "20",
        explanation: "原闭幕日是 17 日。第二版的 11 至 17 日共 7 天，第三版需开放 9 天，跳过 14 日周日，最后一天为 20 日。",
      },
    ],
  },
];
