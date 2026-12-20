import common as c
from matplotlib import pyplot as plt
import numpy as np


def main():
    data=c.read_json('phase5_extension/benchmark_summary.json')
    groups=['main1','validation1','test1']
    labels=['200 mẫu gốc','29 mẫu OOD kiểm định','6 mẫu OOD kiểm tra']
    colors=[c.GRAY,c.MID,c.DARK]
    fig,axes=plt.subplots(1,3,figsize=(8,2.65),layout='constrained')
    for ax,s,label in zip(axes,groups,labels):
        vals=[data[s][k]['n'] for k in 'ABC']
        bars=ax.bar(list('ABC'),vals,color=colors,width=.69)
        ax.bar_label(bars,padding=3,fontsize=10)
        ax.set_ylim(0,max(vals)*1.19)
        ax.set_xlabel(label,labelpad=9)
        ax.xaxis.grid(False)
    axes[0].set_ylabel('Tổng số bộ')
    c.save(fig,'phase5_sets')

    fig,ax=plt.subplots(figsize=(8,3.5),layout='constrained')
    arr=np.array([data[g]['C']['vs'+k] for g in groups for k in 'AB'])
    left=np.zeros(6)
    y=np.array([0,1,2.6,3.6,5.2,6.2])
    for a,col,k in zip(arr.T,[c.DARK,c.LIGHT,c.GRAY],['Thắng','Hòa','Thua']):
        v=100*a/arr.sum(1)
        ax.barh(y,v,left=left,color=col,height=.75,label=k)
        left+=v
    for pos,(w,d,l) in zip(y,arr):
        ax.text(102,pos,f'{w} / {d} / {l}',va='center')
    ax.set_yticks(y,[f'{s}   ·   C so với {k}' for s in ['Gốc','OOD kiểm định','OOD kiểm tra'] for k in 'AB'])
    ax.set_xlim(0,128)
    ax.set_xticks(range(0,101,20),[f'{v}%' for v in range(0,101,20)])
    ax.invert_yaxis()
    ax.yaxis.grid(False)
    ax.legend(ncol=3,loc='lower center',bbox_to_anchor=(.41,1))
    c.save(fig,'phase5_pairs')

    fig,ax=plt.subplots(figsize=(8,2.8),layout='constrained')
    for i,(color,legend) in enumerate([(c.BLUE,'Khởi tạo 1'),(c.DARK,'Khởi tạo 2')]):
        for j,s in enumerate(['main','matched','validation','test']):
            if i and not j:continue
            v=data[s+str(i+1)]['C']
            a,n=v['fallback'],v['files']
            b=ax.barh(j+(.19 if i else -.19) if j else j,100*a/n,height=.34,color=color,label=legend if j==1 else None)
            ax.bar_label(b,labels=[f'{a}/{n}'],padding=4)
    ax.set_yticks(range(4),['Gốc · 200 mẫu','Gốc · 40 mẫu chung','OOD kiểm định','OOD kiểm tra'])
    ax.set_xticks(range(0,101,20),[f'{v}%' for v in range(0,101,20)])
    ax.invert_yaxis()
    ax.set_xlim(0,113)
    ax.yaxis.grid(False)
    ax.legend(ncol=2,loc='lower center',bbox_to_anchor=(.5,1))
    c.save(fig,'phase5_guard')
