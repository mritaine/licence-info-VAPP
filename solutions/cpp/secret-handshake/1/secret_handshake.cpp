#include "secret_handshake.h"
#include <bitset>
#include <vector>
#include <string>

namespace secret_handshake {
std::vector<std::string>const moves = {"wink","double blink","close your eyes", "jump"};
std::vector<std::string> commands(int num){
    std::vector<std::string> handshake = {};
    std::bitset<5> to_bits(num);
    if (to_bits[4] == 1){
        for (int i = 3; i >= 0; i--){
            if (to_bits[i]){
            handshake.push_back(moves[i]);
            }
        }
    }
    else{
        for (int i = 0; i <= 3; i++){
            if (to_bits[i]){
            handshake.push_back(moves[i]);
            }
        }
    }
    return handshake;
} 

}  // namespace secret_handshake
