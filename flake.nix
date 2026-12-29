{
  description = "UI component library for Blood apps";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    blood-nix = {
      url = "github:grisetio/blood-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = {
    self,
    nixpkgs,
    blood-nix,
  }: let
    inherit (nixpkgs) lib;
    forAllSystems = lib.genAttrs (builtins.attrNames blood-nix.packages);

    # What a build or shell needs to compile Blood's `ui` package.
    uiToolchain = system: let
      pkgs = nixpkgs.legacyPackages.${system};
      nativeLibraries = with pkgs; [
        fontconfig
        freetype
        harfbuzz
        libxcb
        libxkbcommon
        wayland
        blood-nix.packages.${system}.blood-ui
      ];
      headers = map (library: "${lib.getDev library}/include") nativeLibraries;

      # Blood only lets a fetched package read system headers that sit beside the
      # compiler (anomalyco/blood#1775), so copy the ones `ui` needs there.
      clang = (blood-nix.lib.${system}.selectBlood {src = ./.;}).cc.overrideAttrs (previous: {
        postFixup =
          previous.postFixup
          + ''
            for headers in ${toString headers}; do
              cp -rL --no-preserve=mode "$headers"/. "$out/include/"
            done
            cp -r "$out"/include/freetype2/. "$out"/include/harfbuzz/. "$out/include/"
          '';
      });
    in
      lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
        # Library outputs only: the `dev` outputs would add refused header paths.
        buildInputs = map lib.getLib nativeLibraries;
        BLOOD_CC = "${clang}/bin/clang";
      };
  in {
    packages = forAllSystems (system: {
      default = blood-nix.lib.${system}.buildBloodPackage ({
          pname = "bloodyui-gallery";
          version = "0.1.0";
          src = ./.;
          entry = "gallery.main";
          doLint = true;
        }
        // uiToolchain system);
    });

    checks = forAllSystems (system: {
      inherit (self.packages.${system}) default;
    });

    devShells = forAllSystems (system: {
      default = blood-nix.lib.${system}.mkDevShell ({src = ./.;} // uiToolchain system);
    });

    formatter = forAllSystems (system: blood-nix.formatter.${system});
  };
}
