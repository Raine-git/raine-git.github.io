begin;
alter table public.editor_files add column if not exists revision text generated always as (md5(content)) stored;
insert into public.editor_files (path, content) values
('content/site.json', '{
  "home": {
    "title": "Hi, I''m Raine",
    "text": "Welcome to my website, I document my thoughts, write long-form blog articles, and share photo albums. Take a look around!",
    "blogsCard": {
      "title": "Articles",
      "text": "Deep dives into tech, life, and whatever goes on inside my tiny head."
    },
    "albumsCard": {
      "title": "Photo Albums",
      "text": "Some of my photography work"
    },
    "aboutCard": {
      "title": "About & Contact",
      "text": "Learn more about me and find ways to get in touch."
    }
  },
  "about": {
    "initial": "RT.",
    "subtitle": "they/them",
    "bio": "Bio coming soon. But I need to fill this up with text to see what it looks like so blah blah blah blah blah blah I like Taylor Swift sue me blah blah blah blah. Have a great day!",
    "profileImage": "/images/profile.jpeg",
    "name": "Raine T."
  },
  "socials": [
    {
      "type": "github",
      "name": "GitHub",
      "handle": "Raine-git",
      "url": "https://github.com/Raine-git",
      "letter": ""
    },
    {
      "type": "discord",
      "name": "Discord",
      "handle": "house_that_always_raine",
      "url": "example.com",
      "letter": ""
    },
    {
      "type": "custom",
      "name": "Wikipedia",
      "handle": "Singular they",
      "url": "https://en.wikipedia.org/wiki/Singular_they",
      "letter": "W"
    }
  ],
  "contact": {
    "email": "thegoodnoodle1989@gmail.com",
    "cards": [
      {
        "icon": "mail",
        "title": "Email",
        "value": "thegoodnoodle1989@gmail.com",
        "url": "mailto:thegoodnoodle1989@gmail.com"
      },
      {
        "icon": "call",
        "title": "Phone number",
        "value": "+41 79 199 38 67",
        "url": "tel:+41791993867"
      }
    ]
  }
}
'),
('content/albums/conan-gray-is-so-hot.json', '{
  "title": "conan gray is so hot",
  "description": "pics from The Wishbone World Tour - Conan Gray\nParis Night",
  "date": "2026-05-18",
  "draft": false,
  "photos": [
    {
      "src": "/uploads/mw1hd3ah-d838cecaaf72.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd3k6-9f06268cf3a4.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd3qa-5a87740435df.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd43j-d08927459b77.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd4b4-a49c59123ca7.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd4w8-4207b15f1cbb.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd52c-30b747b67684.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd57n-32b47bb73a3f.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd5c7-d35a1000e444.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd5gl-1382e5a1625d.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd5l0-ff1eb93d0244.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd5w5-ae820897f1fb.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd68t-4b907cf1462b.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd6se-aaca7650da3c.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd72c-240808673bc4.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd7lh-a35aa29d73d7.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd817-566302e1cce6.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd91g-005cc11fca4c.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hd9fw-db87481276c9.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hda6g-388963cd7885.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdah5-f0ff05d142a6.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdapd-2d1ad295c2e4.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdb6x-da47d65600d7.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdbgr-50f17be85b7b.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdc0s-0dcea5b1a91c.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdcik-c678f1f86495.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hddga-a088bc2fa334.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hde0m-51ad79c8cdfc.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdedl-c901a0aa26a5.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdekd-5a9a737488a3.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdes3-ed7a103e0551.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdf0j-1aea5e623344.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdfj9-f1665e093c5e.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdg2k-71c75c4aa469.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdgqv-5fb9d43ff63f.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdhdu-71b4355a3162.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdiu1-2127f66725fd.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdj6u-d8698d82c186.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdjl2-7315c1fde750.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdjrs-51f7cf2587a3.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdjyf-c25056a42c86.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdkhx-684887cb50a8.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdl3d-e6149e850699.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdlxm-477ab098464c.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdmtm-1dae1a874dba.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdnkg-1b7ffba48136.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdo2d-30ba21d9028b.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdo9z-6c446ee0dfbf.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdohf-1a2967514a37.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdpdj-fe9c29eb7e14.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdpo3-8202b9aef594.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdqm7-b2693e18defc.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdr6k-b37a135f8ffd.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdrxr-01c69fde9082.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hds5j-7a9e0b23ea31.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdsiu-8d1ae1ea440a.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdsua-ecda4417ebe2.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdt1r-39f83e643665.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdt9u-b57543f850b1.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdthg-ea4ea6d4bd6f.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdtwi-6d2003bcadc7.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdu32-eb5525fe6ea1.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1hdubh-db92e331e562.jpeg",
      "caption": ""
    }
  ],
  "cover": "/uploads/mw1hd5l0-ff1eb93d0244.jpeg"
}
'),
('content/albums/samsung-galaxy-note9-transparent-back-glass-mod.json', '{
  "title": "Samsung Galaxy Note9 Transparent Back Glass Mod",
  "description": "",
  "date": "2026-11-04",
  "draft": true,
  "photos": [
    {
      "src": "/uploads/mw1h53ex-75a12a805d85.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1h53yl-86a64ed44a47.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1h54wq-6276f039f6ad.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1h5585-fb5eab0b4ce5.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1h55pd-07ae106d2a1e.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1h56f1-76b859499784.jpeg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1h56p1-733479d9180b.jpeg",
      "caption": ""
    }
  ],
  "cover": "/uploads/mw1h53ex-75a12a805d85.jpeg"
}
'),
('content/albums/starbucks.json', '{
  "title": "Starbucks!",
  "description": "",
  "date": "2025-09-14",
  "draft": false,
  "photos": [
    {
      "src": "/uploads/mw1fyf5c-689f84d4a802.jpg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1fyf9p-22b04752286f.jpg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1fyfcp-67f6c796a16c.jpg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1fyff0-ed1857d319d4.jpg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1fyfi6-4ce7c14bdffc.jpg",
      "caption": ""
    },
    {
      "src": "/uploads/mw1fyfks-4318d52d5f89.jpg",
      "caption": ""
    }
  ],
  "cover": "/uploads/mw1fyf5c-689f84d4a802.jpg"
}
')
on conflict (path) do nothing;
commit;
