"""Zilá base identity (shared by the creature and the 1994 photo)."""
import os

ZILA_PHENOTYPE = {"gender": 0.0, "age": 0.93, "muscle": 0.35, "weight": 0.12, "proportions": 0.75, "height": 0.8,
                  "cupsize": 0.25, "firmness": 0.1, "race": {"african": 0.92, "caucasian": 0.05, "asian": 0.03}}

ZILA_TARGETS = [("head-fat-decr", 0.6), ("l-cheek-bones-incr", 0.7), ("r-cheek-bones-incr", 0.7),
                ("l-cheek-volume-decr", 0.6), ("r-cheek-volume-decr", 0.6), ("l-eye-push1-in", 0.4),
                ("r-eye-push1-in", 0.4), ("mouth-angles-down", 0.25), ("chin-prominent-incr", 0.3),
                ("head-oval", 0.4), ("nose-flaring-incr", 0.4), ("nose-nostrils-width-incr", 0.35), ("nose-point-width-incr", 0.25),
                ("l-cheek-trans-down", 0.4), ("r-cheek-trans-down", 0.4), ("l-eye-eyefold-down", 0.4), ("r-eye-eyefold-down", 0.4),
                ("l-eye-corner2-down", 0.25), ("r-eye-corner2-down", 0.25), ("forehead-temple-decr", 0.4), ("neck-scale-horiz-decr", 0.3),
                ("mouth-lowerlip-volume-decr", 0.2), ("mouth-upperlip-volume-decr", 0.25),
                ("l-eye-bag-incr", 0.5), ("r-eye-bag-incr", 0.5)]


def zila_spec(game=True, mouth_open=0.0, clothes=None):
    import vzlib as V
    t = list(ZILA_TARGETS)
    if mouth_open:
        t.append((V.unit_target('mouth-open'), mouth_open))
    return dict(name='zila', height=1.80, phenotype=ZILA_PHENOTYPE, targets=t,
                eyes="high-poly/high-poly.mhclo",
                eyebrows=("eyebrow010/eyebrow010.mhclo" if game else "mindfront_eyebrows_09/mindfront_eyebrows_09.mhclo"),
                eyelashes=("eyelashes02/eyelashes02.mhclo" if game else "mindfront_eyelashes_03/mindfront_eyelashes_03.mhclo"),
                teeth="teeth_base/teeth_base.mhclo", clothes=clothes or [])
