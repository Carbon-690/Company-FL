# Personalization form prototype

Run this from the `FL-Website` directory.

```sh
python3 -m http.server 4180 --bind 127.0.0.1 --directory playgrounds/personalization-form-prototype
```

Open the [local form](http://127.0.0.1:4180/) and choose a gift from the header. All six forms share the Valentine Edition layout and use fields specific to the selected gift. Select **Fill with sample details**, edit the form, then select **Continue to delivery** to review your entries. Each gift keeps its own draft while the tab is open.

Valentine Edition also offers **Open gift preview**. Its preview shows only the filled checklist items, in order. Photos and selected audio stay in the browser, and the prototype ends at the review step.
