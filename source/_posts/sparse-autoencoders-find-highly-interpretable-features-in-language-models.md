---
title: Sparse Autoencoders Find Highly Interpretable Features in Language Models
date: 2026-12-31 12:00:00
categories:
  - 论文
tags:
top_img: /images/SAE_2.jpg
cover: /images/SAE_1.png
---

![SAE](/images/SAE_1.png)

SAE：将模型内部的激活向量拆成稀疏的特征组合。稀疏度适中时，可以用稀疏特征重构向量；然而稀疏度过高时，重构误差也会增大。需要选择一个合适的稀疏度。同时，随着层数的增加，预测效果也会减弱。可能原因是后层特征较为抽象。

可解释性得分：GPT-4写解释，GPT-3.5根据解释预测激活。可解释型得分就是预测与实际的相关系数。

激活修补：把反事实目标句的激活搬到原句中，看原句对下一个词的预测是否变为反目标句（在间接宾语识别（IOI）中）。需要注意的是，激活不是简单的复制粘贴，而是对原句的激活加上(目标句-原句的激活差)×对应特征方向。

消融实验：取激活值较大的特征，对其前一层的每个字典特征进行消融，观察哪个特征消融后的影响较大。如消融``if``后，``(``、``&&``、``then``等语句会受影响。

SAE存在重构损失，而且会导致模型的困惑度上升。它目前最适合残差流，但本文训练字典的流程无法用于MLP中（可能是因为MLP的非线性导致模型学到大量死特征）。同时，本文没有验证其能否泛化。此外，直接用前一层字典的特征乘上MLP权重，再与本层的字典特征比较这一行为是难以找到有意义的连接的。

---

📖 延伸阅读：<a href="/sae-paper-guide/index.html" target="_blank" rel="noopener">Sparse Autoencoders 交互式论文导读（HTML）</a>
