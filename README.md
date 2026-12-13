# Stylefit 3d

Build a personalised app called"Styled". 1. A wardrobe page - a grid of clothing items I have uploaded, each with a photo, a category (top, bottom, dress, shoes, outerwear) and a colour tag. Include an upload button that lets me add a photo of a clothing item.

A stylist page - a button that asks an Al stylist to suggest 3 outfit

combinations from my wardrobe, with a short reason for each combination.

A try-on page - shows my device camera as a live view, with the suggested

outfit shown alongside it and a "Try it on" button.

Style: clean and editorial, like a fashion magazine. Mobile-first.

Use placeholder data for now - we will wire up the backend next.

 users must only ever see their own items.

Make the wardrobe upload real. When I upload a photo:

Store the image file in storage.

Use Al vision to look at the photo and detect the item's category (top, bottom, dress, shoes, outerwear) and its main colour.

Save a row in a wardrobe_items table with the category, colour, the image URL, and the current user.

Show my real items in the wardrobe grid, newest first.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://stylefit-3d.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8ebbcc68-f863-4bca-b6c6-0e2bb548dd36).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
