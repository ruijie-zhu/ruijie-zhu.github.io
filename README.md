# ruijie-zhu.github.io

Personal academic homepage of Rui-Jie Zhu, served as plain static HTML on GitHub Pages (`.nojekyll`, no build step).

- `index.html` — homepage
- `publications/index.html` — publication list (maintained by hand, by year)
- `css/carbon.css` — stylesheet for the homepage and publications (IBM Carbon design language: White theme, Gray 100 header, IBM Plex)
- `css/blog.css` — previous stylesheet, no longer linked
- `css/post.css` — layout for the research posts (loaded after `carbon.css`)
- `js/site.js` — scroll reveal
- `js/fig-*.js` — one self-contained animated SVG per research thread (mounts into `[data-fig="<name>"]`, pauses off-screen, static under reduced motion)
- `research/<slug>/` — short research posts (matmul-free, linear-attention, spikegpt, mga): `index.html` plus `figs.js` with that post's animated figures
- `gpt4-scaling-ladder/`, `turning-points/` — standalone pages with their own inline styles
- `images/` — profile photo and logos

Homepage layout follows [Wenhao Chai](https://wenhaochai.com/)'s website. Earlier design adapted from [Tianyu Gao](https://gaotianyu.xyz)'s website, in turn adapted from [Gregory Gunderson](http://gregorygunderson.com/).
