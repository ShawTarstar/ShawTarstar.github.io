---
title: Toy Models of Superposition
date: 2026-12-15 12:00:00
categories:
  - 论文
tags:
top_img: /images/toy_models_1.jpg
cover: /images/toy_models_2.png
---

![sparsity](/images/toy_models_2.png)

稀疏性较高时，模型会倾向于表现出更多的特征。叠加是使用少于特征数量的维度去表示全部的特征，因此可能导致一个维度里有很多特征，同时产生多义神经元。这时特征方向并不是正交的。叠加可能是用一个维度较小的模型去模拟一个维度更大的模型。叠加程度越高，恢复特征的时候就会有更多干扰。线性模型通常不会出现叠加现象，因为叠加无法恢复干扰；而ReLU可以帮助模型过滤一部分干扰。稀疏性越高，越可能出现特征叠加。特征叠加时可能会出现规律的几何结构。

但是论文主要基于一个比较小的人工模型（Toy Model），所以可能需要去真实大模型中验证。
