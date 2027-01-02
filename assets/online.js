/* All graphs in the order of their videos; those that are online already; their videos; the playlist. make/uploads.py writes this file for every upload. */
GM.PLAN = ['xrd', 'ftir', 'raman', 'uv-vis', 'pl', 'box-plot', 'affinity-diagram', 'correlation-heatmap', '3d-frequency', 'phase-diagram', 'split-plot', 'eye-diagram', 'bpmn-diagram'];
GM.ONLINE = GM.PLAN.slice(0, 6);
GM.VIDEOS = {'xrd': 'https://youtu.be/PyECoCAzycc', 'ftir': 'https://youtu.be/un6nhIquybM', 'raman': 'https://youtu.be/QV8jiWbuSSs', 'uv-vis': 'https://youtu.be/MTD2T1xuIfE', 'pl': 'https://youtu.be/msnFqIVDIng', 'box-plot': 'https://youtu.be/P2SIvifukuo'};
GM.LIST = 'https://www.youtube.com/playlist?list=PLdewXEPYafrw';
