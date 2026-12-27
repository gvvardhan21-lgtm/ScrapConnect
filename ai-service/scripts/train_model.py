#!/usr/bin/env python3
"""Train a reproducible five-class MobileNetV2 transfer-learning model."""
from __future__ import annotations

import argparse, csv, json, random, time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import transforms
from torchvision.models import MobileNet_V2_Weights, mobilenet_v2
from scrap_dataset import CLASSES, CLASS_TO_IDX, ScrapDataset

MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]

def seed_everything(seed: int) -> None:
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)
    torch.use_deterministic_algorithms(True, warn_only=True)

def loaders(root: Path, batch: int, workers: int, seed: int):
    prep = transforms.Compose([transforms.Resize((224, 224)), transforms.ToTensor(), transforms.Normalize(MEAN, STD)])
    train = ScrapDataset(root, "train", transform=prep)
    val = ScrapDataset(root, "validation", transform=prep)
    if train.class_to_idx != CLASS_TO_IDX or val.class_to_idx != CLASS_TO_IDX:
        raise ValueError("Training and validation class mappings differ")
    gen = torch.Generator().manual_seed(seed)
    return (DataLoader(train, batch_size=batch, shuffle=True, num_workers=workers, generator=gen),
            DataLoader(val, batch_size=batch, shuffle=False, num_workers=workers), train)

def scores(logits, labels):
    preds = logits.argmax(1)
    cm = torch.zeros((len(CLASSES), len(CLASSES)), dtype=torch.int64)
    for y, p in zip(labels, preds): cm[y, p] += 1
    tp = cm.diag().float(); precision = tp / cm.sum(0).clamp_min(1); recall = tp / cm.sum(1).clamp_min(1)
    f1 = 2 * precision * recall / (precision + recall).clamp_min(1e-12)
    return {"accuracy": float(tp.sum()/cm.sum()), "macro_precision": float(precision.mean()), "macro_recall": float(recall.mean()), "macro_f1": float(f1.mean()), "confusion_matrix": cm.tolist()}

@torch.no_grad()
def evaluate(model, loader, device):
    model.eval(); all_x=[]; all_y=[]; loss_sum=0.; count=0; criterion=nn.CrossEntropyLoss()
    for x,y in loader:
        x=x.to(device); y=y.to(device); out=model(x); loss_sum += criterion(out,y).item()*len(y); count+=len(y); all_x.append(out.cpu()); all_y.append(y.cpu())
    out=scores(torch.cat(all_x),torch.cat(all_y)); out["loss"]=loss_sum/count
    return out

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--data-dir',type=Path,default=Path(__file__).resolve().parents[1]/'datasets/model-ready'); ap.add_argument('--artifact-dir',type=Path,default=Path(__file__).resolve().parents[1]/'models/mobilenetv2-five-class'); ap.add_argument('--report-dir',type=Path,default=Path(__file__).resolve().parents[1]/'datasets/reports'); ap.add_argument('--epochs',type=int,default=8); ap.add_argument('--batch-size',type=int,default=16); ap.add_argument('--patience',type=int,default=3); ap.add_argument('--seed',type=int,default=42); ap.add_argument('--workers',type=int,default=0)
    a=ap.parse_args(); seed_everything(a.seed); device=torch.device('cpu'); a.artifact_dir.mkdir(parents=True,exist_ok=True); a.report_dir.mkdir(parents=True,exist_ok=True)
    train,val,ds=loaders(a.data_dir,a.batch_size,a.workers,a.seed)
    counts=np.bincount(ds.targets,minlength=5); weights=torch.tensor(len(ds.targets)/(5*counts),dtype=torch.float32)
    model=mobilenet_v2(weights=MobileNet_V2_Weights.IMAGENET1K_V1)
    for p in model.features.parameters(): p.requires_grad=False
    model.classifier[1]=nn.Linear(model.last_channel,len(CLASSES)); model.to(device)
    optimizer=torch.optim.AdamW(model.classifier.parameters(),lr=1e-3); scheduler=torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer,mode='max',factor=.5,patience=1); criterion=nn.CrossEntropyLoss(weight=weights)
    history=[]; best=-1.; stale=0; checkpoint=a.artifact_dir/'best_model.pth'; started=time.time()
    for epoch in range(1,a.epochs+1):
        model.train(); model.features.eval(); loss_sum=0.; n=0
        for x,y in train:
            x=x.to(device); y=y.to(device); optimizer.zero_grad(set_to_none=True); loss=criterion(model(x),y); loss.backward(); optimizer.step(); loss_sum+=loss.item()*len(y); n+=len(y)
        val_result=evaluate(model,val,device); scheduler.step(val_result['macro_f1'])
        row={'epoch':epoch,'train_loss':loss_sum/n,'val_loss':val_result['loss'],'val_accuracy':val_result['accuracy'],'val_macro_precision':val_result['macro_precision'],'val_macro_recall':val_result['macro_recall'],'val_macro_f1':val_result['macro_f1'],'lr':optimizer.param_groups[0]['lr']}; history.append(row); print(json.dumps(row),flush=True)
        if val_result['macro_f1']>best:
            best=val_result['macro_f1']; stale=0; torch.save({'state_dict':model.state_dict(),'classes':CLASSES,'best_epoch':epoch,'val_macro_f1':best},checkpoint)
        else: stale+=1
        if stale>=a.patience: break
    config={'framework':'PyTorch','torch_version':torch.__version__,'torchvision_version':__import__('torchvision').__version__,'architecture':'MobileNetV2','weights':'MobileNet_V2_Weights.IMAGENET1K_V1','classes':CLASSES,'input_size':[224,224],'normalization':{'mean':MEAN,'std':STD},'seed':a.seed,'device':'cpu','batch_size':a.batch_size,'epochs_requested':a.epochs,'epochs_completed':len(history),'class_weights':weights.tolist(),'training_files':len(ds),'validation_files':len(val.dataset),'test_used_for_selection':False,'best_epoch':max(history,key=lambda x:x['val_macro_f1'])['epoch'],'elapsed_seconds':round(time.time()-started,2)}
    (a.artifact_dir/'class_mapping.json').write_text(json.dumps({'index_to_class':CLASSES},indent=2)+'\n'); (a.artifact_dir/'preprocessing.json').write_text(json.dumps(config,indent=2)+'\n'); (a.report_dir/'training_history.json').write_text(json.dumps(history,indent=2)+'\n')
    with (a.report_dir/'training_history.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.DictWriter(f,fieldnames=history[0].keys());w.writeheader();w.writerows(history)
    print(json.dumps({'checkpoint':str(checkpoint),'best_validation_macro_f1':best,'best_epoch':config['best_epoch'],'epochs_completed':len(history),'config':config},indent=2))
if __name__=='__main__': main()
