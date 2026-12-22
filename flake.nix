{
  description = "Node.js demoscene & graphics playground (sharp + skia-canvas)";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs =
    { self, nixpkgs }:
    let
      supportedSystems = [
        "aarch64-darwin"
        "x86_64-darwin"
        "aarch64-linux"
        "x86_64-linux"
      ];
      forAllSystems =
        f:
        nixpkgs.lib.genAttrs supportedSystems (
          system:
          f {
            pkgs = import nixpkgs { inherit system; };
          }
        );
    in
    {
      devShells = forAllSystems (
        { pkgs }:
        {
          default = pkgs.mkShell {
            packages =
              with pkgs;
              [
                ffmpeg
                nodejs_24
                libwebp
                typescript-language-server
                typescript
              ]
              ++ lib.optionals stdenv.isLinux [
                pkg-config
                vips
                fontconfig
                openssl
              ];

            # Helps prebuilt Linux N-API addons (like skia-canvas) find Nix's C++ runtime & fontconfig
            env = pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
              LD_LIBRARY_PATH = pkgs.lib.makeLibraryPath [
                pkgs.stdenv.cc.cc.lib
                pkgs.fontconfig
                pkgs.openssl
              ];
            };

            shellHook = ''
              export PATH="$PWD/node_modules/.bin:$PATH"
            '';
          };
        }
      );
    };
}
