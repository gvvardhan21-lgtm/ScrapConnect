"""Shared five-class dataset loader; intentionally ignores empty Cardboard."""
from pathlib import Path
from PIL import Image
from torch.utils.data import Dataset

CLASSES = ["electronic-waste", "glass", "metal", "paper", "plastic"]
CLASS_TO_IDX = {name: index for index, name in enumerate(CLASSES)}
EXPECTED = {
    "train": {"electronic-waste": 1143, "glass": 279, "metal": 576, "paper": 423, "plastic": 837},
    "validation": {"electronic-waste": 89, "glass": 14, "metal": 60, "paper": 26, "plastic": 61},
    "test": {"electronic-waste": 92, "glass": 20, "metal": 41, "paper": 33, "plastic": 58},
}
EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"}

class ScrapDataset(Dataset):
    def __init__(self, root: Path, split: str, transform=None, verify_counts=True):
        if split not in EXPECTED: raise ValueError(f"Unsupported split: {split}")
        self.root = Path(root) / split; self.transform = transform; self.classes = CLASSES.copy(); self.class_to_idx = CLASS_TO_IDX.copy(); self.samples=[]; self.counts={}
        for name in CLASSES:
            folder = self.root / name
            if not folder.is_dir(): raise FileNotFoundError(f"Missing class directory: {folder}")
            paths=sorted(p for p in folder.rglob("*") if p.is_file() and p.suffix.lower() in EXTENSIONS)
            self.counts[name]=len(paths)
            self.samples.extend((str(p), CLASS_TO_IDX[name]) for p in paths)
        if verify_counts and self.counts != EXPECTED[split]: raise ValueError(f"{split} counts differ: {self.counts} != {EXPECTED[split]}")
        self.targets=[label for _,label in self.samples]
    def __len__(self): return len(self.samples)
    def __getitem__(self, index):
        path,label=self.samples[index]
        with Image.open(path) as im: image=im.convert("RGB")
        if self.transform: image=self.transform(image)
        return image,label
