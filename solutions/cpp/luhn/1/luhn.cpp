#include "luhn.h"
#include <string>
namespace luhn {
    
    std::string spaceless(std::string string_num){
        std::string spaceless_string ="";
        for (unsigned long i = 0 ; i <string_num.length(); i++){
            if ((string_num[i] < '0' || string_num[i] > '9') && string_num[i] != ' '){
                return "";
            }
            if (string_num[i] != ' '){
                spaceless_string += string_num[i];
            }
        }
        return spaceless_string;
    }
    
    bool valid (std::string string_num){
        std::string no_space = spaceless(string_num);
        if (no_space.length() <= 1){
            return false;
        }
        int luhn = 0;
        for (unsigned long i =0; i < no_space.length();i++){
            if (i%2 == 0){
                luhn += (no_space[no_space.length() - i - 1] - '0');
            }
            else {
                char luhn_char = (no_space[no_space.length() - i - 1] - '0') *2;
                if (luhn_char > 9){
                    luhn_char -= 9;
                }
                luhn += luhn_char;
            }
        }
        return luhn % 10 == 0;
    }
}