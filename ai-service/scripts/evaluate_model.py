#!/usr/bin/env python3
"""Evaluate the selected MobileNetV2 checkpoint once on the untouched test split."""
import argparse, json
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import transforms
from torchvision.models import mobilenet_v2
from scrap_dataset import CLASSES, CLASS_TO_IDX, ScrapDataset

def main():
    base=Path(__file__).resolve().parents[1]
    p=argparse.ArgumentParser();p.add_argument('--data-dir',type=Path,default=base/'datasets/model-ready');p.add_argument('--artifact-dir',type=Path,default=base/'models/mobilenetv2-five-class');p.add_argument('--report-dir',type=Path,default=base/'datasets/reports');p.add_argument('--batch-size',type=int,default=16);a=p.parse_args()
    mapping=json.loads((a.artifact_dir/'class_mapping.json').read_text())['index_to_class']; prep=json.loads((a.artifact_dir/'preprocessing.json').read_text()); mean=prep['normalization']['mean'];std=prep['normalization']['std']
    ds=ScrapDataset(a.data_dir,'test',transform=transforms.Compose([transforms.Resize((224,224)),transforms.ToTensor(),transforms.Normalize(mean,std)]))
    if mapping!=CLASSES or ds.class_to_idx!=CLASS_TO_IDX: raise ValueError(f'class mapping mismatch: {ds.class_to_idx} != {mapping}')
    model=mobilenet_v2(weights=None);model.classifier[1]=nn.Linear(model.last_channel,len(mapping)); ckpt=torch.load(a.artifact_dir/'best_model.pth',map_location='cpu',weights_only=True);model.load_state_dict(ckpt['state_dict']);model.eval()
    loader=DataLoader(ds,batch_size=a.batch_size,shuffle=False,num_workers=0); cm=np.zeros((len(mapping),len(mapping)),dtype=int);loss_sum=0.;criterion=nn.CrossEntropyLoss()
    with torch.inference_mode():
        for x,y in loader:
            out=model(x);loss_sum+=criterion(out,y).item()*len(y);pred=out.argmax(1)
            for actual,guess in zip(y.tolist(),pred.tolist()):cm[actual,guess]+=1
    tp=np.diag(cm);prec=tp/np.maximum(cm.sum(0),1);rec=tp/np.maximum(cm.sum(1),1);f1=2*prec*rec/np.maximum(prec+rec,1e-12)
    result={'sample_count':len(ds),'accuracy':float(tp.sum()/cm.sum()),'macro_precision':float(prec.mean()),'macro_recall':float(rec.mean()),'macro_f1':float(f1.mean()),'test_loss':loss_sum/len(ds),'classes':mapping,'per_class':{c:{'precision':float(prec[i]),'recall':float(rec[i]),'f1':float(f1[i]),'support':int(cm[i].sum())} for i,c in enumerate(mapping)},'confusion_matrix':cm.tolist(),'checkpoint_best_epoch':ckpt['best_epoch'],'checkpoint_validation_macro_f1':ckpt['val_macro_f1'],'test_used_for_checkpoint_selection':False}
    a.report_dir.mkdir(parents=True,exist_ok=True);(a.report_dir/'model_evaluation_summary.json').write_text(json.dumps(result,indent=2)+'\n');(a.report_dir/'confusion_matrix.csv').write_text('actual/predicted,'+','.join(mapping)+'\n'+'\n'.join(c+','+','.join(map(str,row)) for c,row in zip(mapping,cm.tolist()))+'\n')
    rows=['class,precision,recall,f1,support']+[f"{c},{v['precision']:.6f},{v['recall']:.6f},{v['f1']:.6f},{v['support']}" for c,v in result['per_class'].items()];(a.report_dir/'classification_report.csv').write_text('\n'.join(rows)+'\n');print(json.dumps(result,indent=2))
if __name__=='__main__':main()
