# Troubleshooting

What to check when something does not show or does not come out as you expected.

## The screen is black or the 3D does not load

1. Update the browser.
2. Turn on graphics acceleration in its settings and open it again.
3. Try another browser. If it works there, the problem is in the first one.

The 3D needs WebGL 2. Remote desktops and some virtual machines do not offer it.

## It stutters

- Close other tabs with video or 3D.
- In **Settings**, hide the containers at rest, which is what helps the most.
- Plug in the laptop.

## I cannot find a container

The search looks at the containers that are in the terminal now. If it has already left, look for it in the [history](movimientos.md).

## The layout I drew has gone

The layout is kept in the browser of that computer. It is lost if you clear the site data or use a private window. Save it to a file from **Design**.

## An order is in the list but not on the layout

The name of its block does not match any on the layout. The [warning](tos.md#warnings) over the list says which one it is. See how the TOS writes it and correct it in one of the two places.

![A yard block with its crane, which has the name written on the beam](../../../web/img/orden.jpg)

## A ship has no place assigned

Its call lacks the ETA, the ETD or one of the two bollards. With all four it is drawn at the quay.

## The times of the ships are wrong

The time zone of the server is not that of the terminal, or the list comes in UTC without saying so. How times are read is in [Files](ficheros.md#times).

## A file goes to the errors folder

Next to it there is a `.txt` with the reason. The most common ones are in [Error messages](ficheros.md#error-messages).

## Support

Write to [hello@openterminal.eu](mailto:hello@openterminal.eu) or open an issue on [GitHub](https://github.com/nats0x/openterminal/issues). Say which browser you use, what you were doing and what came up, without real data from your terminal.
