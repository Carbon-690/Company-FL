# Order success playground

From `FL-Website`, start the preview with the website’s installed dependencies.

```sh
./node_modules/.bin/vite playgrounds/order-success --configLoader native
```

Open [the paid gift confirmation](http://127.0.0.1:4324/), [free gift confirmation](http://127.0.0.1:4324/?order=free), or [test payment confirmation](http://127.0.0.1:4324/?order=test). **View your order** opens the playground’s **My orders** dashboard at `/account#orders`. If prompted, choose **Continue as sample buyer** to sign in first. In the paid and free samples, **Refresh order status** in My orders first prepares the gift, then marks email and WhatsApp delivered one at a time. Test delivery stays paused.

Sign-in and delivery progress survive reloads in the current browser tab. Use **Create another gift** to reset the sample order. The playground simulates link and QR code delivery for paid gifts and link-only delivery for free gifts. Sample PDFs use the website’s receipt renderer and download on request.
