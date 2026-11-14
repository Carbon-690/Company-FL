# Product card galleries

The user approved the proposed per-product gallery architecture on 11 November 2026. Administrators upload, remove, reorder images and choose a cover without editing website code. Customer cards show only that product's saved images.

Use the existing Supabase database and Storage. Add ordered product media with generated immutable object paths, public image reads, administrator-only writes, and JPEG/PNG/WebP validation (5 MiB each, up to 10 images). The first image is the cover. Migrate each existing cover to one gallery entry; never seed a product with other products' artwork. Empty galleries show an intentional placeholder.

The admin editor gets a focused thumbnail manager with previews, multi-file upload, descriptions, move controls, cover selection and removal. Gallery actions save immediately, with progress and errors, while unsaved product text remains intact. The existing product Save button continues to save product details. Public cards consume gallery data and retain artwork dots, plus touch swipe and keyboard access.

Approach: storage-backed media records fit the existing backend and the approved request. Repository assets require code deployments, and pasted URLs alone do not provide uploads. No redesign, payment/fulfillment changes, new dependencies, commit, push or website publication is included.
